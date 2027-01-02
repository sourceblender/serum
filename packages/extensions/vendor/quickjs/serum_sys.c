/* `__sys(what, ...)`: the system calls under Serum's own `node:fs`, `node:os` and `process` (node.blood).
 * Each answers at once, as Node's `…Sync` functions do. One that fails throws the name of its error, "ENOENT". */
#include "quickjs.h"
#include <errno.h>
#include <stdlib.h>
#include <string.h>

/* What a script opened. It ends with the script at the latest. */
struct File {
    struct File *next;
    int fd;
};
struct File **serum_js_files(JSContext *ctx);
JSValue serum_js_zip(JSContext *ctx, int argc, JSValueConst *argv);
JSValue serum_js_net(JSContext *ctx, int argc, JSValueConst *argv);
JSValue serum_js_tls(JSContext *ctx, int argc, JSValueConst *argv);
JSValue serum_js_wasm(JSContext *ctx, int argc, JSValueConst *argv);

#ifdef _WIN32
void serum_js_close_all(struct File *files) { (void)files; }

JSValue serum_js_sys(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self; (void)argc; (void)argv;
    return JS_Throw(ctx, JS_NewString(ctx, "ENOSYS"));
}
#else
#include <dirent.h>
#include <fcntl.h>
#include <ifaddrs.h>
#include <limits.h>
#include <net/if.h>
#include <netdb.h>
#include <netinet/in.h>
#include <signal.h>
#include <stdio.h>
#include <pwd.h>
#include <sys/resource.h>
#include <sys/socket.h>
#include <sys/random.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <sys/utsname.h>
#include <time.h>
#include <unistd.h>
#ifdef __APPLE__
#include <crt_externs.h>
#include <mach/mach.h>
#include <mach-o/dyld.h>
#include <net/if_dl.h>
#include <sys/mount.h>
#include <sys/sysctl.h>
#else
#include <netpacket/packet.h>
#include <sys/statfs.h>
#include <sys/sysinfo.h>
#endif

extern char **environ;

/* More than this in one file is refused: an extension shares its memory with the whole program. */
#define MOST (128u * 1024 * 1024)

static JSValue refuse(JSContext *ctx, int why) {
    static const struct { int code; const char *name; } names[] = {
#define E(x) { x, #x }
        E(EACCES), E(EAGAIN), E(EBADF), E(EBUSY), E(EEXIST), E(EFBIG), E(EINVAL), E(EIO), E(EISDIR), E(ELOOP), E(EMFILE),
        E(ENAMETOOLONG), E(ENFILE), E(ENOENT), E(ENOMEM), E(ENOSPC), E(ENOTDIR), E(ENOTEMPTY), E(ENXIO), E(EPERM),
        E(EROFS), E(ESRCH), E(ENOTSUP), E(EDQUOT), E(ESTALE), E(ETXTBSY), E(EXDEV),
        E(EADDRINUSE), E(EADDRNOTAVAIL), E(EAFNOSUPPORT), E(ECONNABORTED), E(ECONNREFUSED), E(ECONNRESET), E(EHOSTDOWN),
        E(EHOSTUNREACH), E(EISCONN), E(EMSGSIZE), E(ENETDOWN), E(ENETUNREACH), E(ENOBUFS), E(ENOTCONN), E(ENOTSOCK),
        E(EPIPE), E(EPROTOTYPE), E(ETIMEDOUT),
#undef E
    };
    for (size_t i = 0; i < sizeof names / sizeof *names; i++)
        if (names[i].code == why) return JS_Throw(ctx, JS_NewString(ctx, names[i].name));
    return JS_Throw(ctx, JS_NewString(ctx, "EIO"));
}

static void *resize(JSRuntime *rt, void *opaque, void *data, size_t size) {
    (void)rt; (void)opaque;
    if (size) return realloc(data, size);
    free(data);
    return NULL;
}

/* Never waits: without a writer a named pipe reads as empty, and one that has nothing yet is EAGAIN. */
static JSValue read_all(JSContext *ctx, const char *path) {
    int fd = open(path, O_RDONLY | O_CLOEXEC | O_NONBLOCK), why = 0;
    if (fd < 0) return refuse(ctx, errno);
    struct stat st;
    size_t len = 0, room = 0;
    char *data = NULL;
    if (fstat(fd, &st) < 0) why = errno;
    else if (S_ISDIR(st.st_mode)) why = EISDIR;
    else if (st.st_size > (off_t)MOST) why = EFBIG;
    else room = (size_t)st.st_size + 4096;
    if (!why && !(data = malloc(room))) why = ENOMEM;
    while (!why) {
        ssize_t n = read(fd, data + len, room - len);
        if (n == 0) break;
        if (n < 0) { if (errno != EINTR) why = errno; continue; }
        len += (size_t)n;
        if (len > MOST) why = EFBIG;
        else if (len == room) {
            char *more = realloc(data, room *= 2);
            if (more) data = more; else why = ENOMEM;
        }
    }
    close(fd);
    if (why) { free(data); return refuse(ctx, why); }
    JSValue out = JS_NewArrayBuffer(ctx, (uint8_t *)data, len, 0, resize, NULL, false);
    /* Without memory for the object around them, the bytes are still ours. */
    if (JS_IsException(out)) free(data);
    return out;
}

static JSValue write_all(JSContext *ctx, const char *path, JSValueConst bytes, const char *flag, int mode) {
    size_t len;
    uint8_t *data = JS_GetArrayBuffer(ctx, &len, bytes);
    if (!data && len) return JS_EXCEPTION;
    int how = O_WRONLY | O_CREAT | O_CLOEXEC | O_NONBLOCK | (flag[0] == 'a' ? O_APPEND : O_TRUNC) | (strchr(flag, 'x') ? O_EXCL : 0);
    int fd = open(path, how, (mode_t)mode), why = 0;
    if (fd < 0) return refuse(ctx, errno);
    for (size_t at = 0; at < len && !why;) {
        ssize_t n = write(fd, data + at, len - at);
        if (n >= 0) at += (size_t)n; else if (errno != EINTR) why = errno;
    }
    if (close(fd) < 0 && !why && errno != EINTR) why = errno;
    return why ? refuse(ctx, why) : JS_UNDEFINED;
}

/* Puts `value` at `i` of the array `out`. Without memory for it `out` becomes the exception, and stays that. */
static void put(JSContext *ctx, JSValue *out, uint32_t i, JSValue value) {
    if (!JS_IsException(*out) && !JS_IsException(value) && JS_SetPropertyUint32(ctx, *out, i, value) >= 0) return;
    if (JS_IsException(*out)) JS_FreeValue(ctx, value);
    JS_FreeValue(ctx, *out);
    *out = JS_EXCEPTION;
}

static JSValue stat_of(JSContext *ctx, const struct stat *st) {
#ifdef __APPLE__
#define AT(x) ((double)st->st_##x##timespec.tv_sec * 1000 + (double)st->st_##x##timespec.tv_nsec / 1e6)
    double born = AT(birth);
#else
#define AT(x) ((double)st->st_##x##tim.tv_sec * 1000 + (double)st->st_##x##tim.tv_nsec / 1e6)
    double born = AT(c);
#endif
    double all[] = { (double)st->st_dev, st->st_mode, (double)st->st_nlink, st->st_uid, st->st_gid, (double)st->st_rdev,
        (double)st->st_blksize, (double)st->st_ino, (double)st->st_size, (double)st->st_blocks, AT(a), AT(m), AT(c), born };
#undef AT
    JSValue out = JS_NewArray(ctx);
    for (uint32_t i = 0; i < sizeof all / sizeof *all; i++) put(ctx, &out, i, JS_NewFloat64(ctx, all[i]));
    return out;
}

/* Each entry as its type's letter and its name. */
static JSValue list(JSContext *ctx, const char *path) {
    DIR *dir = opendir(path);
    if (!dir) return refuse(ctx, errno);
    JSValue out = JS_NewArray(ctx);
    struct dirent *e;
    uint32_t n = 0;
    while ((errno = 0, e = readdir(dir))) {
        if (!strcmp(e->d_name, ".") || !strcmp(e->d_name, "..")) continue;
        struct stat st;
        mode_t m = fstatat(dirfd(dir), e->d_name, &st, AT_SYMLINK_NOFOLLOW) < 0 ? 0 : st.st_mode;
        char kind = S_ISREG(m) ? 'f' : S_ISDIR(m) ? 'd' : S_ISLNK(m) ? 'l' : S_ISFIFO(m) ? 'p' : S_ISSOCK(m) ? 's' : S_ISCHR(m) ? 'c' : S_ISBLK(m) ? 'b' : '?';
        char text[sizeof e->d_name + 2];
        int len = snprintf(text, sizeof text, "%c%s", kind, e->d_name);
        put(ctx, &out, n++, JS_NewStringLen(ctx, text, (size_t)len));
        if (JS_IsException(out)) break;
    }
    int why = e ? 0 : errno;
    closedir(dir);
    if (why) { JS_FreeValue(ctx, out); return refuse(ctx, why); }
    return out;
}

static JSValue environment(JSContext *ctx) {
    JSValue out = JS_NewArray(ctx);
    uint32_t n = 0;
    for (char **at = environ; at && *at && !JS_IsException(out); at++) put(ctx, &out, n++, JS_NewString(ctx, *at));
    return out;
}

static JSValue machine(JSContext *ctx) {
    struct utsname u;
    if (uname(&u) < 0) return refuse(ctx, errno);
    const char *all[] = { u.sysname, u.release, u.machine, u.nodename };
    JSValue out = JS_NewArray(ctx);
    for (uint32_t i = 0; i < 4; i++) put(ctx, &out, i, JS_NewString(ctx, all[i]));
    return out;
}

/* How many bytes at `s` are one character, or how many to replace as a negative number (as browsers and Node do). */
static int character(const uint8_t *s, size_t left) {
    uint8_t c = s[0], low = 0x80, high = 0xbf;
    int more = c < 0x80 ? 0 : c >= 0xc2 && c <= 0xdf ? 1 : c >= 0xe0 && c <= 0xef ? 2 : c >= 0xf0 && c <= 0xf4 ? 3 : -1;
    if (more < 0) return -1;
    if (c == 0xe0) low = 0xa0; else if (c == 0xed) high = 0x9f; else if (c == 0xf0) low = 0x90; else if (c == 0xf4) high = 0x8f;
    for (int i = 1; i <= more; i++, low = 0x80, high = 0xbf)
        if ((size_t)i >= left || s[i] < low || s[i] > high) return -i;
    return more + 1;
}

static JSValue decode(JSContext *ctx, const uint8_t *data, size_t len) {
    size_t at = 0, n = 0;
    int step;
    while (at < len && (step = character(data + at, len - at)) > 0) at += (size_t)step;
    if (at >= len) return JS_NewStringLen(ctx, len ? (const char *)data : "", len);
    char *out = malloc(at + (len - at) * 3);
    if (!out) return refuse(ctx, ENOMEM);
    for (at = 0; at < len; at += (size_t)abs(step)) {
        step = character(data + at, len - at);
        memcpy(out + n, step > 0 ? (const char *)data + at : "\xef\xbf\xbd", step > 0 ? (size_t)step : 3);
        n += step > 0 ? (size_t)step : 3;
    }
    JSValue text = JS_NewStringLen(ctx, out, n);
    free(out);
    return text;
}

/* What Serum was started with, after its own name. */
static JSValue arguments(JSContext *ctx) {
    JSValue out = JS_NewArray(ctx);
#ifdef __APPLE__
    char **all = *_NSGetArgv();
    for (int i = 1; i < *_NSGetArgc() && !JS_IsException(out); i++) put(ctx, &out, (uint32_t)(i - 1), JS_NewString(ctx, all[i]));
#else
    FILE *from = fopen("/proc/self/cmdline", "re");
    if (!from) return out;
    char *one = NULL;
    size_t room = 0;
    for (uint32_t i = 0; getdelim(&one, &room, 0, from) > 0 && !JS_IsException(out); i++) if (i) put(ctx, &out, i - 1, JS_NewString(ctx, one));
    free(one);
    fclose(from);
#endif
    return out;
}

/* The file that runs. */
static JSValue program(JSContext *ctx) {
    char path[PATH_MAX + 1], whole[PATH_MAX + 1];
#ifdef __APPLE__
    uint32_t room = sizeof path;
    if (_NSGetExecutablePath(path, &room)) return refuse(ctx, ENAMETOOLONG);
#else
    strcpy(path, "/proc/self/exe");
#endif
    return realpath(path, whole) ? JS_NewString(ctx, whole) : refuse(ctx, errno);
}

/* At most `most` bytes of an open file, from `at` or, when that's negative, from where it is. */
static JSValue read_some(JSContext *ctx, int fd, long long at, size_t most) {
    uint8_t *data = malloc(most ? most : 1);
    if (!data) return refuse(ctx, ENOMEM);
    ssize_t n;
    do n = at < 0 ? read(fd, data, most) : pread(fd, data, most, (off_t)at); while (n < 0 && errno == EINTR);
    int why = errno;
    JSValue out = n < 0 ? refuse(ctx, why) : JS_NewArrayBufferCopy(ctx, data, (size_t)n);
    free(data);
    return out;
}

static JSValue write_some(JSContext *ctx, int fd, long long at, JSValueConst bytes) {
    size_t len;
    uint8_t *data = JS_GetArrayBuffer(ctx, &len, bytes);
    if (!data && len) return JS_EXCEPTION;
    ssize_t n;
    do n = at < 0 ? write(fd, data, len) : pwrite(fd, data, len, (off_t)at); while (n < 0 && errno == EINTR);
    return n < 0 ? refuse(ctx, errno) : JS_NewInt64(ctx, n);
}

/* Two times in milliseconds: last read and last changed. */
static void times_of(const char *text, struct timeval out[2]) {
    char *rest = (char *)text;
    for (int i = 0; i < 2; i++) {
        long long us = (long long)(strtod(rest, &rest) * 1000);
        out[i].tv_sec = us / 1000000 - (us % 1000000 < 0);
        out[i].tv_usec = us % 1000000 + (us % 1000000 < 0 ? 1000000 : 0);
    }
}

static JSValue open_file(JSContext *ctx, const char *path, int flags, mode_t mode) {
    struct File *file = malloc(sizeof *file), **files = serum_js_files(ctx);
    if (!file) return refuse(ctx, ENOMEM);
    file->fd = open(path, flags, mode);
    if (file->fd < 0) {
        int why = errno;
        free(file);
        return refuse(ctx, why);
    }
    file->next = *files;
    *files = file;
    return JS_NewInt32(ctx, file->fd);
}

/* For serum_net.c, whose sockets are closed like files. */
JSValue serum_js_refuse(JSContext *ctx, int why) { return refuse(ctx, why); }
int serum_js_keep(JSContext *ctx, int fd) {
    struct File *file = malloc(sizeof *file), **files = serum_js_files(ctx);
    if (!file) return -1;
    file->fd = fd;
    file->next = *files;
    *files = file;
    return 0;
}

/* Only what this script opened. */
static JSValue close_file(JSContext *ctx, int fd) {
    for (struct File **at = serum_js_files(ctx); *at; at = &(*at)->next) {
        struct File *file = *at;
        if (file->fd != fd) continue;
        *at = file->next;
        free(file);
        return close(fd) < 0 ? refuse(ctx, errno) : JS_UNDEFINED;
    }
    return refuse(ctx, EBADF);
}

void serum_js_close_all(struct File *files) {
    while (files) {
        struct File *file = files;
        files = file->next;
        close(file->fd);
        free(file);
    }
}

/* The numbers that this system has for errors and signals, `["ENOENT", 2, ...]`. */
#define N(name) { #name, name },
static const struct { const char *name; int number; } ERRORS[] = {
    N(E2BIG) N(EACCES) N(EADDRINUSE) N(EADDRNOTAVAIL) N(EAFNOSUPPORT) N(EAGAIN) N(EALREADY) N(EBADF) N(EBADMSG)
    N(EBUSY) N(ECANCELED) N(ECHILD) N(ECONNABORTED) N(ECONNREFUSED) N(ECONNRESET) N(EDEADLK) N(EDESTADDRREQ) N(EDOM)
    N(EDQUOT) N(EEXIST) N(EFAULT) N(EFBIG) N(EHOSTUNREACH) N(EIDRM) N(EILSEQ) N(EINPROGRESS) N(EINTR) N(EINVAL) N(EIO)
    N(EISCONN) N(EISDIR) N(ELOOP) N(EMFILE) N(EMLINK) N(EMSGSIZE) N(EMULTIHOP) N(ENAMETOOLONG) N(ENETDOWN)
    N(ENETRESET) N(ENETUNREACH) N(ENFILE) N(ENOBUFS) N(ENODATA) N(ENODEV) N(ENOENT) N(ENOEXEC) N(ENOLCK) N(ENOLINK)
    N(ENOMEM) N(ENOMSG) N(ENOPROTOOPT) N(ENOSPC) N(ENOSR) N(ENOSTR) N(ENOSYS) N(ENOTCONN) N(ENOTDIR) N(ENOTEMPTY)
    N(ENOTSOCK) N(ENOTSUP) N(ENOTTY) N(ENXIO) N(EOPNOTSUPP) N(EOVERFLOW) N(EPERM) N(EPIPE) N(EPROTO)
    N(EPROTONOSUPPORT) N(EPROTOTYPE) N(ERANGE) N(EROFS) N(ESPIPE) N(ESRCH) N(ESTALE) N(ETIME) N(ETIMEDOUT) N(ETXTBSY)
    N(EWOULDBLOCK) N(EXDEV)
}, SIGNALS[] = {
    N(SIGHUP) N(SIGINT) N(SIGQUIT) N(SIGILL) N(SIGTRAP) N(SIGABRT) N(SIGIOT) N(SIGBUS) N(SIGFPE) N(SIGKILL) N(SIGUSR1)
    N(SIGSEGV) N(SIGUSR2) N(SIGPIPE) N(SIGALRM) N(SIGTERM) N(SIGCHLD) N(SIGCONT) N(SIGSTOP) N(SIGTSTP) N(SIGTTIN)
    N(SIGTTOU) N(SIGURG) N(SIGXCPU) N(SIGXFSZ) N(SIGVTALRM) N(SIGPROF) N(SIGWINCH) N(SIGIO)
#ifdef SIGSTKFLT
    N(SIGSTKFLT)
#endif
#ifdef SIGPOLL
    N(SIGPOLL)
#endif
#ifdef SIGPWR
    N(SIGPWR)
#endif
#ifdef SIGINFO
    N(SIGINFO)
#endif
    N(SIGSYS)
};
#undef N

static JSValue numbers_of(JSContext *ctx, int of_errors) {
    JSValue out = JS_NewArray(ctx);
    size_t n = of_errors ? sizeof ERRORS / sizeof *ERRORS : sizeof SIGNALS / sizeof *SIGNALS;
    for (size_t i = 0; i < n; i++) {
        JS_SetPropertyUint32(ctx, out, (uint32_t)(2 * i), JS_NewString(ctx, of_errors ? ERRORS[i].name : SIGNALS[i].name));
        JS_SetPropertyUint32(ctx, out, (uint32_t)(2 * i + 1), JS_NewInt32(ctx, of_errors ? ERRORS[i].number : SIGNALS[i].number));
    }
    return out;
}

/* What the system has and this program takes: memory, processors, loads, seconds it runs, this program's memory and time. */
static JSValue usage(JSContext *ctx) {
    double all = 0, unused = 0, up = 0, mine = 0, loads[3] = { 0, 0, 0 };
    struct rusage used;
#ifdef __APPLE__
    uint64_t bytes = 0;
    size_t len = sizeof bytes;
    if (!sysctlbyname("hw.memsize", &bytes, &len, NULL, 0)) all = (double)bytes;
    vm_statistics_data_t pages;
    mach_msg_type_number_t count = HOST_VM_INFO_COUNT;
    if (host_statistics(mach_host_self(), HOST_VM_INFO, (host_info_t)&pages, &count) == KERN_SUCCESS) unused = (double)pages.free_count * (double)sysconf(_SC_PAGESIZE);
    struct timeval started, now;
    len = sizeof started;
    if (!sysctlbyname("kern.boottime", &started, &len, NULL, 0) && !gettimeofday(&now, NULL)) up = (double)(now.tv_sec - started.tv_sec);
    struct mach_task_basic_info task;
    count = MACH_TASK_BASIC_INFO_COUNT;
    if (task_info(mach_task_self(), MACH_TASK_BASIC_INFO, (task_info_t)&task, &count) == KERN_SUCCESS) mine = (double)task.resident_size;
#else
    struct sysinfo info;
    if (!sysinfo(&info)) { all = (double)info.totalram * info.mem_unit; unused = (double)info.freeram * info.mem_unit; up = (double)info.uptime; }
    FILE *file = fopen("/proc/meminfo", "r");
    if (file) {
        char line[128];
        unsigned long long kb;
        while (fgets(line, sizeof line, file)) if (sscanf(line, "MemAvailable: %llu", &kb) == 1) unused = (double)kb * 1024;
        fclose(file);
    }
    if ((file = fopen("/proc/self/statm", "r"))) {
        unsigned long long size, held;
        if (fscanf(file, "%llu %llu", &size, &held) == 2) mine = (double)held * (double)sysconf(_SC_PAGESIZE);
        fclose(file);
    }
#endif
    (void)getloadavg(loads, 3);
    memset(&used, 0, sizeof used);
    getrusage(RUSAGE_SELF, &used);
    const double values[] = {
        all, unused, (double)sysconf(_SC_NPROCESSORS_ONLN), loads[0], loads[1], loads[2], up, mine,
        (double)used.ru_utime.tv_sec * 1e6 + used.ru_utime.tv_usec, (double)used.ru_stime.tv_sec * 1e6 + used.ru_stime.tv_usec,
        (double)used.ru_maxrss, (double)used.ru_minflt, (double)used.ru_majflt, (double)used.ru_inblock, (double)used.ru_oublock, (double)used.ru_nvcsw, (double)used.ru_nivcsw,
    };
    JSValue out = JS_NewArray(ctx);
    for (uint32_t i = 0; i < sizeof values / sizeof *values; i++) JS_SetPropertyUint32(ctx, out, i, JS_NewFloat64(ctx, values[i]));
    return out;
}

/* Who runs this: the numbers of the user and the group, both as they are and as they count, and of the parent program. Then
 * name, home and shell. */
static JSValue person(JSContext *ctx) {
    JSValue out = JS_NewArray(ctx);
    const int64_t ids[] = { getuid(), getgid(), geteuid(), getegid(), getppid() };
    for (uint32_t i = 0; i < 5; i++) JS_SetPropertyUint32(ctx, out, i, JS_NewInt64(ctx, ids[i]));
    struct passwd about, *found = NULL;
    char text[4096];
    if (!getpwuid_r(getuid(), &about, text, sizeof text, &found) && found) {
        JS_SetPropertyUint32(ctx, out, 5, JS_NewString(ctx, found->pw_name));
        JS_SetPropertyUint32(ctx, out, 6, JS_NewString(ctx, found->pw_dir));
        JS_SetPropertyUint32(ctx, out, 7, JS_NewString(ctx, found->pw_shell));
    }
    return out;
}

/* Each processor: its name, MHz, and the milliseconds it spent for users, nice ones, the system, idle and on interrupts. */
static JSValue processors(JSContext *ctx) {
    JSValue out = JS_NewArray(ctx);
    uint32_t at = 0;
#ifdef __APPLE__
    char name[256] = "unknown";
    size_t len = sizeof name;
    sysctlbyname("machdep.cpu.brand_string", name, &len, NULL, 0);
    uint64_t hz = 0;
    len = sizeof hz;
    if (sysctlbyname("hw.cpufrequency", &hz, &len, NULL, 0)) hz = 2400000000;
    natural_t count;
    processor_cpu_load_info_data_t *loads;
    mach_msg_type_number_t size;
    if (host_processor_info(mach_host_self(), PROCESSOR_CPU_LOAD_INFO, &count, (processor_info_array_t *)&loads, &size) != KERN_SUCCESS) return out;
    const double tick = 1000.0 / (double)sysconf(_SC_CLK_TCK);
    for (natural_t i = 0; i < count; i++) {
        const double values[] = { (double)(hz / 1000000), loads[i].cpu_ticks[0] * tick, loads[i].cpu_ticks[3] * tick, loads[i].cpu_ticks[1] * tick, loads[i].cpu_ticks[2] * tick, 0 };
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, name));
        for (int j = 0; j < 6; j++) JS_SetPropertyUint32(ctx, out, at++, JS_NewFloat64(ctx, values[j]));
    }
    vm_deallocate(mach_task_self(), (vm_address_t)loads, size * sizeof(integer_t));
#else
    /* The names stand in another file, which `node_more.blood` reads. */
    FILE *file = fopen("/proc/stat", "r");
    if (!file) return out;
    char line[512];
    const double tick = 1000.0 / (double)sysconf(_SC_CLK_TCK);
    while (fgets(line, sizeof line, file)) {
        unsigned long long user, nice, system, idle, wait, irq;
        /* The first line, "cpu  1 2 3", is all of them together. */
        if (strncmp(line, "cpu", 3) || line[3] < '0' || line[3] > '9') continue;
        if (sscanf(line, "cpu%*u %llu %llu %llu %llu %llu %llu", &user, &nice, &system, &idle, &wait, &irq) != 6) continue;
        const double values[] = { 0, user * tick, nice * tick, system * tick, idle * tick, irq * tick };
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, "unknown"));
        for (int j = 0; j < 6; j++) JS_SetPropertyUint32(ctx, out, at++, JS_NewFloat64(ctx, values[j]));
    }
    fclose(file);
#endif
    return out;
}

/* Each address of this computer that is up: interface, family, address, netmask, whether it's only for this computer, scope.
 * Of family 0 is the address of the hardware itself. */
static JSValue interfaces(JSContext *ctx) {
    struct ifaddrs *all;
    if (getifaddrs(&all) < 0) return refuse(ctx, errno);
    JSValue out = JS_NewArray(ctx);
    uint32_t at = 0;
    for (struct ifaddrs *one = all; one; one = one->ifa_next) {
        if (!one->ifa_addr || !(one->ifa_flags & IFF_UP) || !(one->ifa_flags & IFF_RUNNING)) continue;
        char address[NI_MAXHOST] = "", mask[NI_MAXHOST] = "";
        int family = one->ifa_addr->sa_family == AF_INET ? 4 : one->ifa_addr->sa_family == AF_INET6 ? 6 : 0;
        double scope = 0;
        if (family) {
            const socklen_t len = family == 4 ? sizeof(struct sockaddr_in) : sizeof(struct sockaddr_in6);
            getnameinfo(one->ifa_addr, len, address, sizeof address, NULL, 0, NI_NUMERICHOST);
            if (one->ifa_netmask) {
                one->ifa_netmask->sa_family = one->ifa_addr->sa_family;
                getnameinfo(one->ifa_netmask, len, mask, sizeof mask, NULL, 0, NI_NUMERICHOST);
            }
            if (family == 6) scope = ((struct sockaddr_in6 *)one->ifa_addr)->sin6_scope_id;
        } else {
            const unsigned char *bytes = NULL;
#ifdef __APPLE__
            const struct sockaddr_dl *link = (const struct sockaddr_dl *)one->ifa_addr;
            if (link->sdl_family == AF_LINK && link->sdl_alen == 6) bytes = (const unsigned char *)LLADDR(link);
#else
            const struct sockaddr_ll *link = (const struct sockaddr_ll *)one->ifa_addr;
            if (link->sll_family == AF_PACKET && link->sll_halen == 6) bytes = link->sll_addr;
#endif
            if (!bytes) continue;
            snprintf(address, sizeof address, "%02x:%02x:%02x:%02x:%02x:%02x", bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5]);
        }
        address[strcspn(address, "%")] = 0;
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, one->ifa_name));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewInt32(ctx, family));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, address));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewString(ctx, mask));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewBool(ctx, one->ifa_flags & IFF_LOOPBACK));
        JS_SetPropertyUint32(ctx, out, at++, JS_NewFloat64(ctx, scope));
    }
    freeifaddrs(all);
    return out;
}

static JSValue call(JSContext *ctx, const char *what, const char *a, const char *b, int number, JSValueConst bytes) {
#define IS(name) (!strcmp(what, name))
#define DONE(x) ((x) < 0 ? refuse(ctx, errno) : JS_UNDEFINED)
    char path[PATH_MAX + 1];
    struct stat st;
    if (IS("cwd")) return getcwd(path, sizeof path) ? JS_NewString(ctx, path) : refuse(ctx, errno);
    if (IS("env")) return environment(ctx);
    if (IS("arguments")) return arguments(ctx);
    if (IS("program")) return program(ctx);
    if (IS("machine")) return machine(ctx);
    if (IS("random")) {
        uint8_t bytes[256];
        return getentropy(bytes, sizeof bytes) < 0 ? refuse(ctx, errno) : JS_NewArrayBufferCopy(ctx, bytes, sizeof bytes);
    }
    if (IS("errors")) return numbers_of(ctx, 1);
    if (IS("signals")) return numbers_of(ctx, 0);
    if (IS("usage")) return usage(ctx);
    if (IS("person")) return person(ctx);
    /* What AsyncLocalStorage knows now, and another one in its place. */
    if (IS("context")) return JS_GetAsyncContext(ctx);
    if (IS("keep")) {
        JS_SetAsyncContext(ctx, JS_DupValue(ctx, bytes));
        return JS_UNDEFINED;
    }
    /* What has become of a promise: 0 nothing yet, 1 a value, 2 an error. */
    if (IS("promise")) {
        const int state = JS_PromiseState(ctx, bytes);
        if (state < 0) return refuse(ctx, EINVAL);
        JSValue out = JS_NewArray(ctx);
        JS_SetPropertyUint32(ctx, out, 0, JS_NewInt32(ctx, state));
        JS_SetPropertyUint32(ctx, out, 1, state ? JS_PromiseResult(ctx, bytes) : JS_UNDEFINED);
        return out;
    }
    if (IS("groups")) {
        gid_t all[256];
        const int count = getgroups(256, all);
        if (count < 0) return refuse(ctx, errno);
        JSValue out = JS_NewArray(ctx);
        for (int i = 0; i < count; i++) JS_SetPropertyUint32(ctx, out, (uint32_t)i, JS_NewInt64(ctx, all[i]));
        return out;
    }
    if (IS("processors")) return processors(ctx);
    if (IS("interfaces")) return interfaces(ctx);
    if (IS("clock")) {
        struct timespec now;
        clock_gettime(CLOCK_MONOTONIC, &now);
        return JS_NewBigInt64(ctx, (int64_t)now.tv_sec * 1000000000 + now.tv_nsec);
    }
    if (IS("kill")) return DONE(kill((pid_t)atoll(a), number));
    /* Asking changes it for a moment, so it's put back. */
    if (IS("kernel")) { struct utsname u; return uname(&u) < 0 ? refuse(ctx, errno) : JS_NewString(ctx, u.version); }
    if (IS("umask")) { const mode_t old = umask(number < 0 ? 022 : (mode_t)number); if (number < 0) umask(old); return JS_NewInt32(ctx, old); }
    if (IS("chown")) return DONE(chown(a, (uid_t)atoll(b), (gid_t)number));
    if (IS("lchown")) return DONE(lchown(a, (uid_t)atoll(b), (gid_t)number));
    if (IS("statfs")) {
        struct statfs s;
        if (statfs(a, &s) < 0) return refuse(ctx, errno);
        const double all[] = {(double)s.f_type, (double)s.f_bsize, (double)s.f_blocks, (double)s.f_bfree, (double)s.f_bavail, (double)s.f_files, (double)s.f_ffree};
        JSValue out = JS_NewArray(ctx);
        for (uint32_t i = 0; i < 7; i++) JS_SetPropertyUint32(ctx, out, i, JS_NewFloat64(ctx, all[i]));
        return out;
    }
    if (IS("fchown")) return DONE(fchown(number, (uid_t)atoll(a), (gid_t)atoll(b)));
    if (IS("pid")) return JS_NewInt64(ctx, getpid());
    if (IS("decode")) {
        size_t len;
        uint8_t *data = JS_GetArrayBuffer(ctx, &len, bytes);
        if (!data && len) return JS_EXCEPTION;
        return decode(ctx, data, len);
    }
    if (IS("encode")) return JS_NewArrayBufferCopy(ctx, (const uint8_t *)a, strlen(a));
    if (IS("read")) return read_all(ctx, a);
    if (IS("write")) return write_all(ctx, a, bytes, b, number);
    if (IS("stat")) return stat(a, &st) < 0 ? refuse(ctx, errno) : stat_of(ctx, &st);
    if (IS("lstat")) return lstat(a, &st) < 0 ? refuse(ctx, errno) : stat_of(ctx, &st);
    if (IS("list")) return list(ctx, a);
    if (IS("access")) return DONE(access(a, number));
    if (IS("mkdir")) return DONE(mkdir(a, (mode_t)number));
    if (IS("rmdir")) return DONE(rmdir(a));
    if (IS("unlink")) return DONE(unlink(a));
    if (IS("rename")) return DONE(rename(a, b));
    if (IS("symlink")) return DONE(symlink(a, b));
    if (IS("chmod")) return DONE(chmod(a, (mode_t)number));
    if (IS("realpath")) {
        char *real = realpath(a, NULL);
        if (!real) return refuse(ctx, errno);
        JSValue out = JS_NewString(ctx, real);
        free(real);
        return out;
    }
    if (IS("readlink")) {
        ssize_t n = readlink(a, path, PATH_MAX);
        return n < 0 ? refuse(ctx, errno) : JS_NewStringLen(ctx, path, (size_t)n);
    }
    if (IS("mkdtemp")) {
        if (strlen(a) + 6 > PATH_MAX) return refuse(ctx, ENAMETOOLONG);
        snprintf(path, sizeof path, "%sXXXXXX", a);
        return mkdtemp(path) ? JS_NewString(ctx, path) : refuse(ctx, errno);
    }
    /* Never waits for the other end of a pipe. */
    if (IS("open")) return open_file(ctx, a, number | O_CLOEXEC | O_NONBLOCK, (mode_t)atoi(b));
    if (IS("close")) return close_file(ctx, number);
    if (IS("read some")) return read_some(ctx, number, atoll(a), (size_t)atoll(b));
    if (IS("write some")) return write_some(ctx, number, atoll(a), bytes);
    if (IS("fstat")) return fstat(number, &st) < 0 ? refuse(ctx, errno) : stat_of(ctx, &st);
    if (IS("ftruncate")) return DONE(ftruncate(number, (off_t)atoll(a)));
    if (IS("isatty")) return JS_NewBool(ctx, isatty(number));
    if (IS("fsync")) return DONE(fsync(number));
    if (IS("fchmod")) return DONE(fchmod(number, (mode_t)atoi(a)));
    if (IS("link")) return DONE(link(a, b));
    if (IS("utimes") || IS("futimes")) {
        struct timeval times[2];
        times_of(b, times);
        return DONE(IS("utimes") ? utimes(a, times) : futimes(number, times));
    }
    return refuse(ctx, EINVAL);
#undef DONE
#undef IS
}

/* `__sys(what, text, text, number, bytes)` */
JSValue serum_js_sys(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self;
    if (argc && JS_IsString(argv[0])) {
        const char *what = JS_ToCString(ctx, argv[0]);
        const int is_zip = what && !strcmp(what, "zip"), is_net = what && !strcmp(what, "net"), is_tls = what && !strcmp(what, "tls"), is_wasm = what && !strcmp(what, "wasm");
        JS_FreeCString(ctx, what);
        if (is_zip) return serum_js_zip(ctx, argc, argv);
        if (is_net) return serum_js_net(ctx, argc, argv);
        if (is_tls) return serum_js_tls(ctx, argc, argv);
        if (is_wasm) return serum_js_wasm(ctx, argc, argv);
    }
    const char *text[3] = { "", "", "" };
    int32_t number = 0;
    JSValue out = JS_EXCEPTION;
    int i = 0;
    for (; i < 3 && i < argc; i++)
        if (!(text[i] = JS_ToCString(ctx, argv[i]))) break;
    if ((i == 3 || i == argc) && (argc < 4 || !JS_ToInt32(ctx, &number, argv[3])))
        out = call(ctx, text[0], text[1], text[2], number, argc > 4 ? argv[4] : JS_UNDEFINED);
    while (i-- > 0) JS_FreeCString(ctx, text[i]);
    return out;
}
#endif
