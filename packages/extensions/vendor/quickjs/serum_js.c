/* The whole surface between Blood and QuickJS: evaluate code, call one global function with a
 * JSON string, and collect the strings JS passes to __send(). The only other ways out are
 * __sys() (serum_sys.c), __run() (serum_run.c) and __terminal(). */
#include "quickjs.h"
#include <stdatomic.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#ifdef _WIN32
#include <windows.h>
typedef SRWLOCK Lock;
#define lock_init(l) InitializeSRWLock(l)
#define lock_take(l) AcquireSRWLockExclusive(l)
#define lock_give(l) ReleaseSRWLockExclusive(l)
#define LOCK_NEW SRWLOCK_INIT
#define nap() Sleep(2)
#else
#include <pthread.h>
#include <unistd.h>
#define LOCK_NEW PTHREAD_MUTEX_INITIALIZER
#define nap() usleep(2000)
typedef pthread_mutex_t Lock;
#define lock_init(l) pthread_mutex_init(l, NULL)
#define lock_take(l) pthread_mutex_lock(l)
#define lock_give(l) pthread_mutex_unlock(l)
#endif

JSValue serum_js_sys(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv);
JSValue serum_js_run(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv);
int serum_js_zip_begin(JSContext *ctx);
int serum_js_net_begin(JSContext *ctx);
int serum_js_tls_begin(JSContext *ctx);
int serum_js_wasm_begin(JSContext *ctx);
struct File;
void serum_js_close_all(struct File *files);

typedef struct Msg {
    struct Msg *next;
    size_t len;
    char data[];
} Msg;

typedef struct {
    Lock lock;             /* held for one whole exchange */
    JSRuntime *rt;
    JSContext *ctx;
    Msg *head, *tail;
    size_t queued, max_queued;
    uint64_t deadline_ms; /* 0: none */
    atomic_int aborted;    /* set from another thread */
    Msg *error;            /* the last exception, "text\x01stack" */
    JSValue recv;          /* what answers go to, once a script took __recv's place */
    struct File *files;    /* what __sys() opened and nobody closed yet */
    int32_t wish;          /* the number of its __terminal(true), until it gives that back */
} Vm;

struct File **serum_js_files(JSContext *ctx) { return &((Vm *)JS_GetContextOpaque(ctx))->files; }

static uint64_t now_ms(void) {
#ifdef _WIN32
    return GetTickCount64();
#else
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (uint64_t)t.tv_sec * 1000 + (uint64_t)t.tv_nsec / 1000000;
#endif
}

static int on_interrupt(JSContext *ctx, void *opaque) {
    (void)ctx;
    Vm *vm = opaque;
    return atomic_load(&vm->aborted) || (vm->deadline_ms && now_ms() >= vm->deadline_ms);
}

/* For serum_wasm.c, whose loops QuickJS doesn't see. */
int serum_js_is_late(JSContext *ctx) { return on_interrupt(ctx, JS_GetContextOpaque(ctx)); }

/* For serum_run.c. Waiting for somebody else isn't computing, so it doesn't count against the script. */
int serum_js_is_over(JSContext *ctx) { return atomic_load(&((Vm *)JS_GetContextOpaque(ctx))->aborted); }

void serum_js_waited(JSContext *ctx, uint64_t ms) {
    Vm *vm = JS_GetContextOpaque(ctx);
    if (vm->deadline_ms) vm->deadline_ms += ms;
}

/* The terminal of the program. A chat draws on it, and lets go of it while scripts want it for something else. */
static Lock terminal = LOCK_NEW;
static int is_drawn, is_lent, wanted;
/* Grows with every wish, and when the chat starts or ends the lending itself: what was wanted before counts no more. */
static int32_t wishes, settled;
static atomic_int running;

void serum_js_running(int change) { atomic_fetch_add(&running, change); }

/* Whether a script waits for a program right now. */
int32_t serum_js_waits(void) { return atomic_load(&running) > 0; }

static void forget_wishes(void) {
    wanted = 0;
    settled = ++wishes;
}

/* A chat starts to draw, or doesn't any more. */
void serum_js_drawn(int32_t on) {
    lock_take(&terminal);
    is_drawn = on;
    is_lent = 0;
    forget_wishes();
    lock_give(&terminal);
}

/* The number of the last wish, while somebody wants it. */
int32_t serum_js_wanted(void) {
    lock_take(&terminal);
    int32_t out = is_drawn && wanted > 0 ? wishes : 0;
    lock_give(&terminal);
    return out;
}

void serum_js_lend(void) {
    lock_take(&terminal);
    is_lent = 1;
    lock_give(&terminal);
}

/* Takes it back, and says 0 when somebody wants it still. With `force` nobody does any more. */
int32_t serum_js_take_back(int32_t force) {
    lock_take(&terminal);
    if (force) forget_wishes();
    int32_t done = wanted == 0;
    if (done && !force) is_lent = 0;
    lock_give(&terminal);
    return done;
}

static void give_back(Vm *vm) {
    if (!vm->wish) return;
    lock_take(&terminal);
    if (vm->wish > settled) wanted--;
    vm->wish = 0;
    lock_give(&terminal);
}

/* `__terminal(true)` is back once the chat has let go of it, `__terminal(false)` at once. `__terminal(text, is_error)` writes. */
static JSValue js_terminal(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self;
    Vm *vm = JS_GetContextOpaque(ctx);
    if (argc > 1) {
        size_t len;
        const char *text = JS_ToCStringLen(ctx, &len, argv[0]);
        if (!text) return JS_EXCEPTION;
        FILE *to = JS_ToBool(ctx, argv[1]) ? stderr : stdout;
        fwrite(text, 1, len, to);
        fflush(to);
        JS_FreeCString(ctx, text);
        return JS_UNDEFINED;
    }
    give_back(vm);
    if (!argc || !JS_ToBool(ctx, argv[0])) return JS_UNDEFINED;
    uint64_t began = now_ms();
    lock_take(&terminal);
    vm->wish = ++wishes;
    wanted++;
    for (;;) {
        int waits = is_drawn && !is_lent && vm->wish > settled;
        lock_give(&terminal);
        if (!waits || serum_js_is_over(ctx)) break;
        nap();
        lock_take(&terminal);
    }
    serum_js_waited(ctx, now_ms() - began);
    return JS_UNDEFINED;
}

static int push(Vm *vm, const char *s, size_t len) {
    if (len > vm->max_queued - vm->queued) return -1;
    Msg *m = malloc(sizeof(Msg) + len);
    if (!m) return -1;
    m->next = NULL;
    m->len = len;
    memcpy(m->data, s, len);
    if (vm->tail) vm->tail->next = m; else vm->head = m;
    vm->tail = m;
    vm->queued += len;
    return 0;
}

static JSValue js_send(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    (void)self;
    size_t len;
    const char *s = argc ? JS_ToCStringLen(ctx, &len, argv[0]) : NULL;
    if (!s) return JS_EXCEPTION;
    /* A lone NUL ends the script: whatever it still runs is interrupted. */
    if (len == 1 && !s[0]) {
        atomic_store(&((Vm *)JS_GetContextOpaque(ctx))->aborted, 1);
        JS_FreeCString(ctx, s);
        return JS_UNDEFINED;
    }
    int bad = push(JS_GetContextOpaque(ctx), s, len);
    JS_FreeCString(ctx, s);
    if (bad) return JS_ThrowRangeError(ctx, "output limit exceeded");
    return JS_UNDEFINED;
}

/* Keeps the pending exception apart from the queue, so the caller can report it. */
static int32_t fail(Vm *vm) {
    JSContext *ctx = vm->ctx;
    JSValue e = JS_GetException(ctx);
    size_t len = 0, stack_len = 0;
    const char *s = JS_ToCStringLen(ctx, &len, e);
    if (!s) JS_FreeValue(ctx, JS_GetException(ctx));
    JSValue st = JS_IsObject(e) ? JS_GetPropertyStr(ctx, e, "stack") : JS_UNDEFINED;
    const char *stack = JS_IsString(st) ? JS_ToCStringLen(ctx, &stack_len, st) : NULL;
    free(vm->error);
    vm->error = malloc(sizeof(Msg) + len + 1 + stack_len);
    if (vm->error) {
        vm->error->next = NULL;
        vm->error->len = len + 1 + stack_len;
        if (s) memcpy(vm->error->data, s, len);
        vm->error->data[len] = 1;
        if (stack) memcpy(vm->error->data + len + 1, stack, stack_len);
    }
    if (s) JS_FreeCString(ctx, s);
    if (stack) JS_FreeCString(ctx, stack);
    JS_FreeValue(ctx, st);
    JS_FreeValue(ctx, e);
    return -1;
}

static int32_t settle(Vm *vm, JSValue v) {
    int32_t out;
    if (JS_IsException(v)) out = fail(vm);
    else {
        JS_FreeValue(vm->ctx, v);
        JSContext *c;
        int r;
        while ((r = JS_ExecutePendingJob(vm->rt, &c)) > 0) {}
        out = r < 0 ? fail(vm) : 0;
    }
    JS_ClearKeptObjects(vm->rt); /* the end of a turn */
    return out;
}

void serum_js_free(uint64_t h) {
    Vm *vm = (Vm *)(uintptr_t)h;
    if (!vm) return;
    give_back(vm);
    if (vm->ctx) {
        JS_FreeValue(vm->ctx, vm->recv);
        JS_FreeContext(vm->ctx);
    }
    if (vm->rt) JS_FreeRuntime(vm->rt);
    serum_js_close_all(vm->files);
    while (vm->head) {
        Msg *m = vm->head;
        vm->head = m->next;
        free(m);
    }
    free(vm->error);
    free(vm);
}

/* `reaches_out`: JS also gets __sys(), __run() and __terminal(). Scripts of the model must not. */
uint64_t serum_js_new(uint64_t memory, uint64_t max_queued, int32_t reaches_out) {
    Vm *vm = calloc(1, sizeof *vm);
    if (!vm) return 0;
    lock_init(&vm->lock);
    vm->max_queued = max_queued;
    vm->recv = JS_UNDEFINED;
    vm->rt = JS_NewRuntime();
    vm->ctx = vm->rt ? JS_NewContext(vm->rt) : NULL;
    if (!vm->ctx) {
        serum_js_free((uint64_t)(uintptr_t)vm);
        return 0;
    }
    JS_SetMemoryLimit(vm->rt, memory);
    /* Stay well inside a thread's stack. */
    JS_SetMaxStackSize(vm->rt, 4 * 1024 * 1024);
    JS_SetInterruptHandler(vm->rt, on_interrupt, vm);
    JS_SetContextOpaque(vm->ctx, vm);
    JSValue g = JS_GetGlobalObject(vm->ctx);
    JS_SetPropertyStr(vm->ctx, g, "__send", JS_NewCFunction(vm->ctx, js_send, "__send", 1));
    if (reaches_out && !serum_js_zip_begin(vm->ctx) && !serum_js_net_begin(vm->ctx) && !serum_js_tls_begin(vm->ctx) && !serum_js_wasm_begin(vm->ctx)) {
        JS_SetPropertyStr(vm->ctx, g, "__sys", JS_NewCFunction(vm->ctx, serum_js_sys, "__sys", 5));
        JS_SetPropertyStr(vm->ctx, g, "__run", JS_NewCFunction(vm->ctx, serum_js_run, "__run", 1));
        JS_SetPropertyStr(vm->ctx, g, "__terminal", JS_NewCFunction(vm->ctx, js_terminal, "__terminal", 1));
    }
    JS_FreeValue(vm->ctx, g);
    return (uint64_t)(uintptr_t)vm;
}

/* Milliseconds from now; 0 clears it. */
void serum_js_deadline(uint64_t h, uint64_t ms) {
    Vm *vm = (Vm *)(uintptr_t)h;
    vm->deadline_ms = ms ? now_ms() + ms : 0;
}

/* JS_Eval needs both strings NUL-terminated. */
static JSValue eval(Vm *vm, const char *code, size_t len, const char *name, size_t name_len) {
    char *src = malloc(len + 1), *file = malloc(name_len + 1);
    JSValue v;
    if (src && file) {
        memcpy(src, code, len);
        src[len] = 0;
        memcpy(file, name, name_len);
        file[name_len] = 0;
        v = JS_Eval(vm->ctx, src, len, file, JS_EVAL_TYPE_GLOBAL);
    } else {
        v = JS_ThrowOutOfMemory(vm->ctx);
    }
    free(src);
    free(file);
    return v;
}

int32_t serum_js_eval(uint64_t h, const char *code, size_t len, const char *name, size_t name_len) {
    Vm *vm = (Vm *)(uintptr_t)h;
    JS_UpdateStackTop(vm->rt);
    return settle(vm, eval(vm, code, len, name, name_len));
}

/* Takes a function off the global object, so that no script finds it. */
static JSValue take(JSContext *ctx, JSValueConst g, const char *name) {
    JSValue f = JS_GetPropertyStr(ctx, g, name);
    JSAtom atom = JS_NewAtom(ctx, name);
    JS_DeleteProperty(ctx, g, atom, 0);
    JS_FreeAtom(ctx, atom);
    return f;
}

/* Evaluates `code` to a function and gives it to globalThis.__run. Neither that nor __recv can be seen by it. */
int32_t serum_js_start(uint64_t h, const char *code, size_t len, const char *name, size_t name_len) {
    Vm *vm = (Vm *)(uintptr_t)h;
    JS_UpdateStackTop(vm->rt);
    JSValue g = JS_GetGlobalObject(vm->ctx);
    JSValue run = take(vm->ctx, g, "__run");
    JS_FreeValue(vm->ctx, vm->recv);
    vm->recv = take(vm->ctx, g, "__recv");
    JSValue script = eval(vm, code, len, name, name_len);
    JS_SetAsyncContext(vm->ctx, JS_UNDEFINED);
    JSValue v = JS_IsException(script) ? JS_EXCEPTION : JS_Call(vm->ctx, run, g, 1, &script);
    JS_FreeValue(vm->ctx, script);
    JS_FreeValue(vm->ctx, run);
    JS_FreeValue(vm->ctx, g);
    return settle(vm, v);
}

/* Calls __recv(text) and runs every job it unblocks. */
int32_t serum_js_recv(uint64_t h, const char *text, size_t len) {
    Vm *vm = (Vm *)(uintptr_t)h;
    JS_UpdateStackTop(vm->rt);
    JSValue g = JS_GetGlobalObject(vm->ctx);
    JSValue f = JS_IsUndefined(vm->recv) ? JS_GetPropertyStr(vm->ctx, g, "__recv") : JS_DupValue(vm->ctx, vm->recv);
    JSValue a = JS_NewStringLen(vm->ctx, text, len);
    JS_SetAsyncContext(vm->ctx, JS_UNDEFINED);
    JSValue v = JS_IsException(a) ? JS_EXCEPTION : JS_Call(vm->ctx, f, g, 1, &a);
    JS_FreeValue(vm->ctx, a);
    JS_FreeValue(vm->ctx, f);
    JS_FreeValue(vm->ctx, g);
    return settle(vm, v);
}

/* Ends what runs, for good. Any thread may call it. */
void serum_js_abort(uint64_t h) {
    atomic_store(&((Vm *)(uintptr_t)h)->aborted, 1);
}

/* Whoever sends something holds the lock until they've read what came back. */
void serum_js_lock(uint64_t h) {
    lock_take(&((Vm *)(uintptr_t)h)->lock);
}

void serum_js_unlock(uint64_t h) {
    lock_give(&((Vm *)(uintptr_t)h)->lock);
}

/* Puts the last exception at the head of the queue. */
void serum_js_failure(uint64_t h) {
    Vm *vm = (Vm *)(uintptr_t)h;
    Msg *m = vm->error;
    if (!m) return;
    vm->error = NULL;
    m->next = vm->head;
    vm->head = m;
    if (!vm->tail) vm->tail = m;
    vm->queued += m->len;
}

/* Length of the oldest queued message, or -1 when there is none. */
int64_t serum_js_next(uint64_t h) {
    Vm *vm = (Vm *)(uintptr_t)h;
    return vm->head ? (int64_t)vm->head->len : -1;
}

/* Copies and removes the oldest message; `cap` must be at least its length. */
int32_t serum_js_take(uint64_t h, char *out, size_t cap) {
    Vm *vm = (Vm *)(uintptr_t)h;
    Msg *m = vm->head;
    if (!m || cap < m->len) return -1;
    memcpy(out, m->data, m->len);
    vm->head = m->next;
    if (!vm->head) vm->tail = NULL;
    vm->queued -= m->len;
    free(m);
    return 0;
}
