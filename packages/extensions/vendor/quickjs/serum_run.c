/* `__run({ file, args, env, cwd, input, ms, signal, most, ways })`: runs a program and waits for it, for Node's `spawnSync` and its
 * like (toolshed.blood). `ways` says for each of the three streams: -1 a pipe, -2 nothing, or the descriptor it gets.
 * Gives { pid, status, signal, out, err, error }, or { error } when it couldn't start. */
#include "quickjs.h"
#include <stdint.h>

#ifdef _WIN32
JSValue serum_js_run(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self; (void)argc; (void)argv;
    return JS_ThrowInternalError(ctx, "Serum can't wait for a program on Windows yet");
}
#else
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <signal.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

extern char **environ;

/* Whether the script is to end now, and time that doesn't count as its own (serum_js.c). */
int serum_js_is_over(JSContext *ctx);
void serum_js_waited(JSContext *ctx, uint64_t ms);
void serum_js_running(int change);

typedef struct { uint8_t *data; size_t len, room; } Bytes;

static uint64_t clock_ms(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (uint64_t)t.tv_sec * 1000 + (uint64_t)t.tv_nsec / 1000000;
}

static void shut(int *fd) {
    if (*fd >= 0) close(*fd);
    *fd = -1;
}

/* Both ends stay here: the child gets copies. Never 0, 1 or 2, which the child's own streams go over. */
static int open_pipe(int ends[2]) {
    if (pipe(ends) < 0) { ends[0] = ends[1] = -1; return -1; }
    for (int i = 0; i < 2; i++) {
        if (ends[i] < 3) {
            int higher = fcntl(ends[i], F_DUPFD, 3);
            if (higher < 0) return -1;
            close(ends[i]);
            ends[i] = higher;
        }
        fcntl(ends[i], F_SETFD, FD_CLOEXEC);
    }
    return 0;
}

static char *copied(JSContext *ctx, JSValueConst from, const char *name) {
    JSValue v = JS_GetPropertyStr(ctx, from, name);
    char *out = NULL;
    if (!JS_IsUndefined(v)) {
        const char *s = JS_ToCString(ctx, v);
        if (s) { out = strdup(s); JS_FreeCString(ctx, s); }
    }
    JS_FreeValue(ctx, v);
    return out;
}

static int64_t number_in(JSContext *ctx, JSValueConst from, const char *name) {
    JSValue v = JS_GetPropertyStr(ctx, from, name);
    int64_t n = 0;
    JS_ToInt64(ctx, &n, v);
    JS_FreeValue(ctx, v);
    return n;
}

static void free_words(char **words) {
    if (!words) return;
    for (char **w = words; *w; w++) free(*w);
    free(words);
}

/* The array `name` as the system wants it, or NULL when there is none. */
static char **words_in(JSContext *ctx, JSValueConst from, const char *name) {
    JSValue list = JS_GetPropertyStr(ctx, from, name);
    char **out = NULL;
    if (JS_IsArray(list)) {
        int64_t n = number_in(ctx, list, "length"), i = 0;
        out = calloc((size_t)n + 1, sizeof *out);
        for (; out && i < n; i++) {
            JSValue v = JS_GetPropertyUint32(ctx, list, (uint32_t)i);
            const char *s = JS_ToCString(ctx, v);
            JS_FreeValue(ctx, v);
            if (s) { out[i] = strdup(s); JS_FreeCString(ctx, s); }
            if (!out[i]) { free_words(out); out = NULL; }
        }
    }
    JS_FreeValue(ctx, list);
    return out;
}

/* Reads what is there. 0 once the other side has closed it, or -1 when there is no more room. */
static int take(Bytes *to, int fd) {
    for (;;) {
        if (to->room - to->len < 65536) {
            size_t room = to->room ? to->room * 2 : 131072;
            uint8_t *more = realloc(to->data, room);
            if (!more) return -1;
            to->data = more;
            to->room = room;
        }
        ssize_t n = read(fd, to->data + to->len, 65536);
        if (n > 0) { to->len += (size_t)n; return 1; }
        if (n == 0) return 0;
        if (errno != EINTR) return errno == EAGAIN ? 1 : 0;
    }
}

/* In the child, where only few calls are safe: other threads may have held locks. */
static void become(const char *file, char **args, char **script, char **env, const char *cwd, const int ways[3], int tell) {
    int fds[3], why;
    sigset_t none;
    for (int i = 0; i < 3; i++) {
        fds[i] = ways[i] == -2 ? open("/dev/null", i ? O_WRONLY : O_RDONLY) : ways[i];
        /* Out of the way of the ones that are still to be filled. */
        if (fds[i] >= 0 && fds[i] < 3) fds[i] = fcntl(fds[i], F_DUPFD_CLOEXEC, 3);
        if (fds[i] < 0) goto failed;
    }
    for (int i = 0; i < 3; i++) if (dup2(fds[i], i) < 0) goto failed;
    if (cwd && chdir(cwd) < 0) goto failed;
    for (int s = 1; s < 32; s++) if (s != SIGKILL && s != SIGSTOP) signal(s, SIG_DFL);
    sigemptyset(&none);
    /* What other threads have open is none of its business. */
    for (int fd = 3; fd < 1024; fd++) if (fd != tell) fcntl(fd, F_SETFD, FD_CLOEXEC);
    sigprocmask(SIG_SETMASK, &none, NULL);
    execve(file, args, env);
#ifndef __APPLE__
    /* A script that doesn't say what runs it is one for the shell. Node on a Mac refuses it. */
    if (errno == ENOEXEC) execve("/bin/sh", script, env);
#endif
failed:
    why = errno;
    while (write(tell, &why, sizeof why) < 0 && errno == EINTR) {}
    _exit(127);
}

JSValue serum_js_run(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self;
    if (argc < 1 || !JS_IsObject(argv[0])) return JS_ThrowTypeError(ctx, "__run needs an object");
    JSValueConst ask = argv[0];
    int in[2] = { -1, -1 }, out[2] = { -1, -1 }, err[2] = { -1, -1 }, tell[2] = { -1, -1 }, ways[3], why = 0, status = 0, fits = 1, unsent = 0;
    uint64_t ms = (uint64_t)number_in(ctx, ask, "ms"), began = clock_ms();
    int64_t most = number_in(ctx, ask, "most");
    int with = (int)number_in(ctx, ask, "signal"), is_gone = 0, is_killed = 0;
    size_t input_len = 0, sent = 0;
    Bytes said[2] = { { 0 }, { 0 } };
    pid_t pid = -1;
    char *file = copied(ctx, ask, "file"), *cwd = copied(ctx, ask, "cwd"), **args = words_in(ctx, ask, "args"), **env = words_in(ctx, ask, "env"), **script = NULL;
    JSValue input = JS_GetPropertyStr(ctx, ask, "input"), list = JS_GetPropertyStr(ctx, ask, "ways"), result = JS_UNDEFINED;
    const uint8_t *data = JS_IsUndefined(input) ? NULL : JS_GetArrayBuffer(ctx, &input_len, input);
    for (uint32_t i = 0; i < 3; i++) {
        JSValue v = JS_GetPropertyUint32(ctx, list, i);
        int32_t way = -2;
        JS_ToInt32(ctx, &way, v);
        JS_FreeValue(ctx, v);
        ways[i] = way;
    }
    if (JS_HasException(ctx) || !file || !args) { result = JS_HasException(ctx) ? JS_EXCEPTION : JS_ThrowOutOfMemory(ctx); goto done; }
    size_t n_args = 0;
    while (args[n_args]) n_args++;
    /* `sh file rest…` */
    if (!(script = calloc(n_args + 3, sizeof *script))) { result = JS_ThrowOutOfMemory(ctx); goto done; }
    script[0] = "/bin/sh";
    script[1] = file;
    for (size_t i = 1; i < n_args; i++) script[i + 1] = args[i];

    if (open_pipe(tell) < 0 || (ways[0] == -1 && open_pipe(in) < 0) || (ways[1] == -1 && open_pipe(out) < 0) || (ways[2] == -1 && open_pipe(err) < 0)) why = errno;
    if (!why) {
        /* Nobody's handler may run in the child before its signals are its own. */
        sigset_t all, before;
        sigfillset(&all);
        pthread_sigmask(SIG_SETMASK, &all, &before);
        pid = fork();
        if (pid == 0) {
            int theirs[3] = { ways[0] == -1 ? in[0] : ways[0], ways[1] == -1 ? out[1] : ways[1], ways[2] == -1 ? err[1] : ways[2] };
            become(file, args, script, env ? env : environ, cwd, theirs, tell[1]);
        }
        if (pid < 0) why = errno;
        pthread_sigmask(SIG_SETMASK, &before, NULL);
    }
    shut(&tell[1]); shut(&in[0]); shut(&out[1]); shut(&err[1]);
    if (pid > 0) {
        int code = 0;
        ssize_t n;
        while ((n = read(tell[0], &code, sizeof code)) < 0 && errno == EINTR) {}
        if (n == sizeof code) {
            why = code;
            while (waitpid(pid, &status, 0) < 0 && errno == EINTR) {}
        }
    }
    shut(&tell[0]);
    if (why) {
        result = JS_NewObject(ctx);
        JS_SetPropertyStr(ctx, result, "error", JS_NewInt32(ctx, why));
        goto done;
    }

    serum_js_running(1);
    int *ends[3] = { &in[1], &out[0], &err[0] };
    for (int i = 0; i < 3; i++) if (*ends[i] >= 0) fcntl(*ends[i], F_SETFL, O_NONBLOCK);
    if (!input_len) shut(&in[1]);
#ifdef F_SETNOSIGPIPE
    if (in[1] >= 0) fcntl(in[1], F_SETNOSIGPIPE, 1);
#endif
    while (!is_gone || in[1] >= 0 || out[0] >= 0 || err[0] >= 0) {
        struct pollfd look[3];
        /* A program that is over is heard of by its closed pipes, or a little later. */
        int wait = is_gone ? 50 : (out[0] >= 0 || err[0] >= 0) ? 20 : 2, kill_it = 0;
        for (int i = 0; i < 3; i++) look[i] = (struct pollfd){ .fd = *ends[i], .events = i ? POLLIN : POLLOUT };
        if (poll(look, 3, wait) > 0) {
            if (look[0].revents) {
                /* One that reads no more is no reason to end Serum. */
                sigset_t pipe_only, before;
                sigemptyset(&pipe_only);
                sigaddset(&pipe_only, SIGPIPE);
                pthread_sigmask(SIG_BLOCK, &pipe_only, &before);
                ssize_t n = write(in[1], data + sent, input_len - sent);
                int failed = n < 0 && errno != EAGAIN && errno != EINTR ? errno : 0;
#ifndef F_SETNOSIGPIPE
                struct timespec now = { 0, 0 };
                if (failed == EPIPE) while (sigtimedwait(&pipe_only, NULL, &now) < 0 && errno == EINTR) {}
#endif
                pthread_sigmask(SIG_SETMASK, &before, NULL);
                if (n > 0) sent += (size_t)n;
                if (failed) unsent = failed;
                if (failed || sent == input_len) shut(&in[1]);
            }
            for (int i = 1; i < 3; i++) {
                if (!look[i].revents) continue;
                int more = take(&said[i - 1], *ends[i]);
                if (more <= 0) shut(ends[i]);
                if (more < 0) { fits = 0; kill_it = 1; }
            }
            if (most > 0 && said[0].len + said[1].len > (uint64_t)most && !why) { why = ENOBUFS; kill_it = 1; }
        }
        if (!is_gone) {
            pid_t over = waitpid(pid, &status, WNOHANG);
            if (over == pid || (over < 0 && errno == ECHILD)) is_gone = 1;
        }
        if (ms && !why && clock_ms() - began >= ms) { why = ETIMEDOUT; kill_it = 1; }
        if (serum_js_is_over(ctx)) { kill_it = 1; with = SIGKILL; is_killed = 1; }
        if (kill_it) {
            if (!is_gone) {
                kill(pid, with);
                /* It may take its time over that, and then the script's end goes first. */
                for (;;) {
                    pid_t over = waitpid(pid, &status, WNOHANG);
                    if (over == pid || (over < 0 && errno != EINTR)) break;
                    if (serum_js_is_over(ctx)) { is_killed = 1; kill(pid, SIGKILL); }
                    poll(NULL, 0, 2);
                }
            }
            break;
        }
    }
    serum_js_running(-1);
    serum_js_waited(ctx, clock_ms() - began);
    if (is_killed) {
        result = JS_ThrowInternalError(ctx, "interrupted");
        goto done;
    }
    if (!fits) { result = JS_ThrowOutOfMemory(ctx); goto done; }
    result = JS_NewObject(ctx);
    JS_SetPropertyStr(ctx, result, "pid", JS_NewInt32(ctx, pid));
    if (WIFSIGNALED(status)) JS_SetPropertyStr(ctx, result, "signal", JS_NewInt32(ctx, WTERMSIG(status)));
    else JS_SetPropertyStr(ctx, result, "status", JS_NewInt32(ctx, WEXITSTATUS(status)));
    if (ways[1] == -1) JS_SetPropertyStr(ctx, result, "out", JS_NewArrayBufferCopy(ctx, said[0].data, said[0].len));
    if (ways[2] == -1) JS_SetPropertyStr(ctx, result, "err", JS_NewArrayBufferCopy(ctx, said[1].data, said[1].len));
    if (why || unsent) JS_SetPropertyStr(ctx, result, "error", JS_NewInt32(ctx, why ? why : unsent));
done:
    shut(&in[0]); shut(&in[1]); shut(&out[0]); shut(&out[1]); shut(&err[0]); shut(&err[1]); shut(&tell[0]); shut(&tell[1]);
    free(said[0].data); free(said[1].data); free(script); free(file); free(cwd);
    free_words(args); free_words(env);
    JS_FreeValue(ctx, input);
    JS_FreeValue(ctx, list);
    return result;
}
#endif
