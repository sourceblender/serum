/* `__sys("net", ...)`: the sockets under Serum's own `node:net` and `node:dns` (node_net.blood). Nothing here waits: whoever
 * wants to know asks again. One that fails throws the name of its error, "ECONNREFUSED". */
#include "quickjs.h"

#ifdef _WIN32
int serum_js_net_begin(JSContext *ctx) { (void)ctx; return 0; }
JSValue serum_js_net(JSContext *ctx, int argc, JSValueConst *argv) {
    (void)argc; (void)argv;
    return JS_Throw(ctx, JS_NewString(ctx, "ENOSYS"));
}
#else
#include <errno.h>
#include <fcntl.h>
#include <netdb.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <arpa/inet.h>
#include <net/if.h>
#include <poll.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/un.h>
#include <unistd.h>

/* serum_sys.c */
JSValue serum_js_refuse(JSContext *ctx, int why);
int serum_js_keep(JSContext *ctx, int fd);

/* The address of a name is looked up beside everything else, because that can take seconds. */
struct Search {
    atomic_int holders; /* the thread and the script */
    atomic_int is_over;
    int error;
    int family;
    struct addrinfo *found;
    char name[NI_MAXHOST];
};

static _Atomic JSClassID search_class;

static void let_go(struct Search *s) {
    if (atomic_fetch_sub(&s->holders, 1) != 1) return;
    if (s->found) freeaddrinfo(s->found);
    free(s);
}

static void forget(JSRuntime *rt, JSValueConst value) {
    (void)rt;
    struct Search *s = JS_GetOpaque(value, search_class);
    if (s) let_go(s);
}

static const JSClassDef search_def = { "Search", .finalizer = forget };

int serum_js_net_begin(JSContext *ctx) {
    JSRuntime *rt = JS_GetRuntime(ctx);
    JSClassID mine = 0;
    JS_NewClassID(rt, &mine);
    search_class = mine;
    return JS_NewClass(rt, mine, &search_def);
}

static void *search(void *given) {
    struct Search *s = given;
    struct addrinfo hints = { .ai_family = s->family, .ai_socktype = SOCK_STREAM };
    s->error = getaddrinfo(s->name, NULL, &hints, &s->found);
    atomic_store(&s->is_over, 1);
    let_go(s);
    return NULL;
}

static JSValue look_up(JSContext *ctx, const char *name, int family) {
    struct Search *s = calloc(1, sizeof *s);
    if (!s) return JS_ThrowOutOfMemory(ctx);
    if (strlen(name) >= sizeof s->name) { free(s); return serum_js_refuse(ctx, ENAMETOOLONG); }
    strcpy(s->name, name);
    s->family = family == 4 ? AF_INET : family == 6 ? AF_INET6 : AF_UNSPEC;
    atomic_init(&s->holders, 2);
    JSValue made = JS_NewObjectClass(ctx, (int)search_class);
    if (JS_IsException(made)) { free(s); return made; }
    pthread_t thread;
    pthread_attr_t how;
    pthread_attr_init(&how);
    pthread_attr_setdetachstate(&how, PTHREAD_CREATE_DETACHED);
    const int failed = pthread_create(&thread, &how, search, s);
    pthread_attr_destroy(&how);
    if (failed) { free(s); JS_FreeValue(ctx, made); return serum_js_refuse(ctx, failed); }
    JS_SetOpaque(made, s);
    return made;
}

/* Nothing yet: undefined. Otherwise `[address, family, ...]`, or what went wrong as a word. */
static JSValue found(JSContext *ctx, JSValueConst value) {
    struct Search *s = JS_GetOpaque2(ctx, value, search_class);
    if (!s) return JS_EXCEPTION;
    if (!atomic_load(&s->is_over)) return JS_UNDEFINED;
    if (s->error)
        return JS_NewString(ctx, s->error == EAI_AGAIN ? "EAI_AGAIN" : s->error == EAI_NONAME ? "ENOTFOUND" :
#if defined EAI_NODATA && EAI_NODATA != EAI_NONAME
            s->error == EAI_NODATA ? "ENOTFOUND" :
#endif
            s->error == EAI_MEMORY ? "EAI_MEMORY" : s->error == EAI_SYSTEM ? "EAI_SYSTEM" : "EAI_FAIL");
    JSValue out = JS_NewArray(ctx);
    uint32_t at = 0;
    for (struct addrinfo *one = s->found; one; one = one->ai_next) {
        char text[NI_MAXHOST];
        if (one->ai_family != AF_INET && one->ai_family != AF_INET6) continue;
        if (getnameinfo(one->ai_addr, one->ai_addrlen, text, sizeof text, NULL, 0, NI_NUMERICHOST)) continue;
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, text));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewInt32(ctx, one->ai_family == AF_INET ? 4 : 6));
    }
    return out;
}

union Place {
    struct sockaddr any;
    struct sockaddr_in four;
    struct sockaddr_in6 six;
    struct sockaddr_un file;
    struct sockaddr_storage room;
};

/* `family` is 4, 6, or 0 for a path. */
static int place_of(int family, const char *address, int port, union Place *out, socklen_t *len) {
    memset(out, 0, sizeof *out);
    if (family == 4) {
        out->four.sin_family = AF_INET;
        out->four.sin_port = htons((uint16_t)port);
        *len = sizeof out->four;
        return inet_pton(AF_INET, address, &out->four.sin_addr) == 1 ? 0 : EINVAL;
    }
    if (family == 6) {
        char plain[INET6_ADDRSTRLEN];
        const char *zone = strchr(address, '%');
        const size_t size = zone ? (size_t)(zone - address) : strlen(address);
        if (size >= sizeof plain) return EINVAL;
        memcpy(plain, address, size);
        plain[size] = 0;
        out->six.sin6_family = AF_INET6;
        out->six.sin6_port = htons((uint16_t)port);
        if (zone) out->six.sin6_scope_id = if_nametoindex(zone + 1);
        *len = sizeof out->six;
        return inet_pton(AF_INET6, plain, &out->six.sin6_addr) == 1 ? 0 : EINVAL;
    }
    out->file.sun_family = AF_UNIX;
    if (strlen(address) >= sizeof out->file.sun_path) return EINVAL;
    strcpy(out->file.sun_path, address);
    *len = sizeof out->file;
    return 0;
}

static int make(int family) {
    const int fd = socket(family == 4 ? AF_INET : family == 6 ? AF_INET6 : AF_UNIX, SOCK_STREAM, 0);
    if (fd < 0) return -1;
    fcntl(fd, F_SETFD, FD_CLOEXEC);
    fcntl(fd, F_SETFL, fcntl(fd, F_GETFL) | O_NONBLOCK);
#ifdef SO_NOSIGPIPE
    const int yes = 1;
    setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &yes, sizeof yes);
#endif
    return fd;
}

static JSValue kept(JSContext *ctx, int fd) {
    if (serum_js_keep(ctx, fd)) { close(fd); return serum_js_refuse(ctx, ENOMEM); }
    return JS_NewInt32(ctx, fd);
}

static JSValue lost(JSContext *ctx, int fd) {
    const int why = errno;
    close(fd);
    return serum_js_refuse(ctx, why);
}

static JSValue dial(JSContext *ctx, int family, const char *address, int port) {
    union Place to;
    socklen_t len;
    const int wrong = place_of(family, address, port, &to, &len);
    if (wrong) return serum_js_refuse(ctx, wrong);
    const int fd = make(family);
    if (fd < 0) return serum_js_refuse(ctx, errno);
    if (connect(fd, &to.any, len) < 0 && errno != EINPROGRESS && errno != EINTR) return lost(ctx, fd);
    return kept(ctx, fd);
}

/* `flags`: 1 for IPv6 alone. */
static JSValue open_door(JSContext *ctx, int family, const char *address, int port, int backlog, int flags) {
    union Place at;
    socklen_t len;
    const int wrong = place_of(family, address, port, &at, &len);
    if (wrong) return serum_js_refuse(ctx, wrong);
    const int fd = make(family);
    if (fd < 0) return serum_js_refuse(ctx, errno);
    const int yes = 1, alone = flags & 1;
    if (family) setsockopt(fd, SOL_SOCKET, SO_REUSEADDR, &yes, sizeof yes);
    if (family == 6) setsockopt(fd, IPPROTO_IPV6, IPV6_V6ONLY, &alone, sizeof alone);
    if (bind(fd, &at.any, len) < 0 || listen(fd, backlog) < 0) return lost(ctx, fd);
    return kept(ctx, fd);
}

static JSValue let_in(JSContext *ctx, int fd) {
    int one;
    do one = accept(fd, NULL, NULL); while (one < 0 && errno == EINTR);
    if (one < 0) return errno == EAGAIN || errno == EWOULDBLOCK || errno == ECONNABORTED ? JS_UNDEFINED : serum_js_refuse(ctx, errno);
    fcntl(one, F_SETFD, FD_CLOEXEC);
    fcntl(one, F_SETFL, fcntl(one, F_GETFL) | O_NONBLOCK);
#ifdef SO_NOSIGPIPE
    const int yes = 1;
    setsockopt(one, SOL_SOCKET, SO_NOSIGPIPE, &yes, sizeof yes);
#endif
    return kept(ctx, one);
}

/* Undefined when there's nothing yet, null at the end. */
static JSValue take(JSContext *ctx, int fd) {
    uint8_t data[65536];
    ssize_t n;
    do n = recv(fd, data, sizeof data, 0); while (n < 0 && errno == EINTR);
    if (n < 0) return errno == EAGAIN || errno == EWOULDBLOCK ? JS_UNDEFINED : serum_js_refuse(ctx, errno);
    return n ? JS_NewArrayBufferCopy(ctx, data, (size_t)n) : JS_NULL;
}

/* How much of it went out, from `from` on. */
static JSValue give(JSContext *ctx, int fd, JSValueConst value, int64_t from) {
    size_t size;
    const uint8_t *data = JS_GetUint8Array(ctx, &size, value);
    if (!data) return JS_EXCEPTION;
    if (from < 0 || (uint64_t)from > size) return serum_js_refuse(ctx, EINVAL);
#ifdef MSG_NOSIGNAL
    const int flags = MSG_NOSIGNAL;
#else
    const int flags = 0;
#endif
    ssize_t n;
    do n = send(fd, data + from, size - (size_t)from, flags); while (n < 0 && errno == EINTR);
    if (n < 0) return errno == EAGAIN || errno == EWOULDBLOCK || errno == ENOBUFS ? JS_NewInt32(ctx, 0) : serum_js_refuse(ctx, errno);
    return JS_NewInt64(ctx, n);
}

static JSValue name_of(JSContext *ctx, int fd, int is_other) {
    union Place at;
    socklen_t len = sizeof at;
    memset(&at, 0, sizeof at);
    if ((is_other ? getpeername : getsockname)(fd, &at.any, &len) < 0) return serum_js_refuse(ctx, errno);
    char text[NI_MAXHOST] = "";
    int family = 0, port = 0;
    if (at.any.sa_family == AF_INET || at.any.sa_family == AF_INET6) {
        family = at.any.sa_family == AF_INET ? 4 : 6;
        port = ntohs(family == 4 ? at.four.sin_port : at.six.sin6_port);
        getnameinfo(&at.any, len, text, sizeof text, NULL, 0, NI_NUMERICHOST);
    }
    JSValue out = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx, out, 0, JS_NewString(ctx, text));
    JS_SetPropertyUint32(ctx, out, 1, JS_NewInt32(ctx, family));
    JS_SetPropertyUint32(ctx, out, 2, JS_NewInt32(ctx, port));
    return out;
}

/* `[fd, what, ...]` with 1 to read and 2 to write gives back what each is ready for; 4 is an error or its end. */
static JSValue ready(JSContext *ctx, JSValueConst list) {
    int64_t len = 0;
    if (JS_GetLength(ctx, list, &len)) return JS_EXCEPTION;
    if (len > 20000) return serum_js_refuse(ctx, EINVAL);
    const size_t count = (size_t)len / 2;
    struct pollfd *all = calloc(count ? count : 1, sizeof *all);
    if (!all) return JS_ThrowOutOfMemory(ctx);
    for (size_t i = 0; i < count; i++) {
        int32_t fd = -1, what = 0;
        JSValue a = JS_GetPropertyUint32(ctx, list, (uint32_t)(i * 2)), b = JS_GetPropertyUint32(ctx, list, (uint32_t)(i * 2 + 1));
        const int wrong = JS_ToInt32(ctx, &fd, a) || JS_ToInt32(ctx, &what, b);
        JS_FreeValue(ctx, a);
        JS_FreeValue(ctx, b);
        if (wrong) { free(all); return JS_EXCEPTION; }
        all[i].fd = fd;
        all[i].events = (short)((what & 1 ? POLLIN : 0) | (what & 2 ? POLLOUT : 0));
    }
    poll(all, (nfds_t)count, 0);
    JSValue out = JS_NewArray(ctx);
    for (size_t i = 0; i < count; i++) {
        const short got = all[i].revents;
        JS_SetPropertyUint32(ctx, out, (uint32_t)i, JS_NewInt32(ctx, (got & POLLIN ? 1 : 0) | (got & POLLOUT ? 2 : 0) | (got & (POLLERR | POLLHUP | POLLNVAL) ? 4 : 0)));
    }
    free(all);
    return out;
}

/* ("net", what, ...) */
JSValue serum_js_net(JSContext *ctx, int argc, JSValueConst *argv) {
    char word[12] = "";
    const char *what = argc > 1 ? JS_ToCString(ctx, argv[1]) : NULL;
    if (!what) return JS_EXCEPTION;
    strncpy(word, what, sizeof word - 1);
    JS_FreeCString(ctx, what);
#define IS(name) (!strcmp(word, name))
    if (argc < 3) return serum_js_refuse(ctx, EINVAL);
    if (IS("found")) return found(ctx, argv[2]);
    if (IS("ready")) return ready(ctx, argv[2]);
    int32_t numbers[6] = { 0 };
    const int is_named = IS("look up") || IS("dial") || IS("listen");
    for (int i = is_named ? 3 : 2, n = 0; i < argc && n < 6; i++, n++)
        if (JS_IsNumber(argv[i]) && JS_ToInt32(ctx, &numbers[n], argv[i])) return JS_EXCEPTION;
    if (is_named) {
        const char *name = JS_ToCString(ctx, argv[2]);
        if (!name) return JS_EXCEPTION;
        JSValue out = IS("look up") ? look_up(ctx, name, numbers[0]) : IS("dial") ? dial(ctx, numbers[0], name, numbers[1]) : open_door(ctx, numbers[0], name, numbers[1], numbers[2], numbers[3]);
        JS_FreeCString(ctx, name);
        return out;
    }
    const int fd = numbers[0];
    if (IS("accept")) return let_in(ctx, fd);
    if (IS("read")) return take(ctx, fd);
    if (IS("write") && argc > 3) return give(ctx, fd, argv[3], numbers[2]);
    if (IS("name")) return name_of(ctx, fd, numbers[1]);
    if (IS("error")) {
        int why = 0;
        socklen_t len = sizeof why;
        if (getsockopt(fd, SOL_SOCKET, SO_ERROR, &why, &len) < 0) why = errno;
        return why ? serum_js_refuse(ctx, why) : JS_UNDEFINED;
    }
    if (IS("end")) return shutdown(fd, SHUT_WR) < 0 && errno != ENOTCONN ? serum_js_refuse(ctx, errno) : JS_UNDEFINED;
    if (IS("reset")) {
        const struct linger now = { 1, 0 };
        setsockopt(fd, SOL_SOCKET, SO_LINGER, &now, sizeof now);
        return JS_UNDEFINED;
    }
    if (IS("no delay")) return JS_NewInt32(ctx, setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &numbers[1], sizeof(int)));
    if (IS("keep alive")) return JS_NewInt32(ctx, setsockopt(fd, SOL_SOCKET, SO_KEEPALIVE, &numbers[1], sizeof(int)));
    return serum_js_refuse(ctx, EINVAL);
#undef IS
}
#endif
