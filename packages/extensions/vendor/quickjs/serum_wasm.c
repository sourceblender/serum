/* WebAssembly for extensions: wasm3 (vendor/wasm3) runs it, and wasm.blood makes the objects that scripts see.
 *
 * `__sys("wasm", what, …)`. A store holds instances that can share memories, tables and globals. An instance is known by its
 * number in its store, a function by `instance * 2^24 + index + 1`, where 0 is null. What else a script may refer to
 * (`externref`) is a number too, and wasm.blood keeps what it stands for.
 *
 * A memory can move when it grows, and scripts look right into it. They only run when WebAssembly calls one of them or is done,
 * so `settle` cuts off every view of a memory that changed at these two places, before any script sees it. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "quickjs.h"
#include "m3_env.h"

#define STACK_BYTES (1024 * 1024)
#define REFILL 20000000
#define MOST_MEMORY 0x40000000u /* of a whole store */
#define FUNCTIONS 16777216.0

JSValue serum_js_wasm(JSContext *ctx, int argc, JSValueConst *argv);
int serum_js_wasm_begin(JSContext *ctx);
int serum_js_is_late(JSContext *ctx);

struct View { IM3Memory memory; uint8_t *at; size_t size; JSValue buffer; };

struct Store {
    int users;            /* the script's object, and every buffer that shows a memory */
    IM3Environment environment;
    IM3Runtime runtime;
    IM3Module *instances;
    uint8_t **codes;      /* the bytes of each; wasm3 reads them as long as it runs */
    uint32_t count;
    struct View *views;
    uint32_t view_count;
    JSContext *ctx;       /* of the call that runs now */
    JSValueConst host;    /* and whom it asks for what was imported */
};

static _Atomic JSClassID store_class;
static const char in_script[] = "[script] an exception";
static const char too_long[] = "[script] too long";

static void leave(struct Store *s) {
    if (--s->users) return;
    if (s->runtime) m3_FreeRuntime(s->runtime);
    if (s->environment) m3_FreeEnvironment(s->environment);
    for (uint32_t i = 0; i < s->count; i++) free(s->codes[i]);
    free(s->codes);
    free(s->instances);
    free(s->views);
    free(s);
}

static void forget_store(JSRuntime *rt, JSValueConst value) {
    struct Store *s = JS_GetOpaque(value, store_class);
    if (!s) return;
    for (uint32_t i = 0; i < s->view_count; i++) JS_FreeValueRT(rt, s->views[i].buffer);
    s->view_count = 0;
    leave(s);
}

/* The buffers it holds lead back to everything, and the collector has to know. */
static void mark_store(JSRuntime *rt, JSValueConst value, JS_MarkFunc *mark) {
    struct Store *s = JS_GetOpaque(value, store_class);
    for (uint32_t i = 0; s && i < s->view_count; i++) JS_MarkValue(rt, s->views[i].buffer, mark);
}

static const JSClassDef store_def = { "WasmStore", .finalizer = forget_store, .gc_mark = mark_store };

int serum_js_wasm_begin(JSContext *ctx) {
    JSRuntime *rt = JS_GetRuntime(ctx);
    JSClassID mine = 0;
    JS_NewClassID(rt, &mine);
    store_class = mine;
    return JS_NewClass(rt, mine, &store_def);
}

/* wasm3 has used up what it was given: a moment to see whether the script may still go on. */
M3Result serum_wasm_tired(IM3Runtime runtime) {
    struct Store *s = m3_GetUserData(runtime);
    if (s && s->ctx && serum_js_is_late(s->ctx)) return too_long;
    runtime->gasRemaining = REFILL;
    return m3Err_none;
}

static struct Store *new_store(void) {
    struct Store *s = calloc(1, sizeof *s);
    if (!s) return NULL;
    s->users = 1;
    s->host = JS_UNDEFINED;
    if ((s->environment = m3_NewEnvironment())) s->runtime = m3_NewRuntime(s->environment, STACK_BYTES, s);
    if (!s->runtime) { leave(s); return NULL; }
    m3_SetResourceLimit(s->runtime, c_m3Limit_GasUnits, REFILL);
    m3_SetResourceLimit(s->runtime, c_m3Limit_MemoryBytes, MOST_MEMORY);
    return s;
}

/* What went wrong, as `[kind, words]`. The kinds: "compile", "link", "load" for what it starts with, "run". */
static JSValue wrong(JSContext *ctx, struct Store *s, const char *kind, M3Result result) {
    if (result == in_script) return JS_EXCEPTION;
    if (result == too_long) {
        JSValue over = JS_NewInternalError(ctx, "interrupted");
        JS_SetUncatchableError(ctx, over);
        return JS_Throw(ctx, over);
    }
    JSValue out = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx, out, 0, JS_NewString(ctx, kind));
    JS_SetPropertyUint32(ctx, out, 1, JS_NewString(ctx, result));
    if (s) {
        M3ErrorInfo more;
        m3_GetErrorInfo(s->runtime, &more);
        if (more.message && more.result == result) JS_SetPropertyUint32(ctx, out, 2, JS_NewString(ctx, more.message));
        m3_ResetErrorInfo(s->runtime);
    }
    return JS_Throw(ctx, out);
}

/* --- Memories */
static void *no_longer(JSRuntime *rt, void *opaque, void *ptr, size_t size) {
    (void)rt; (void)ptr;
    if (size == 0) leave(opaque);
    return NULL;
}

static uint8_t *start_of(IM3Memory memory) { return memory->mallocated ? m3MemData(memory->mallocated) : NULL; }
static size_t size_of(IM3Memory memory) { return memory->mallocated ? memory->mallocated->length : 0; }

static void settle(JSContext *ctx, struct Store *s) {
    for (uint32_t i = 0; i < s->view_count; i++) {
        struct View *v = &s->views[i];
        if (v->at == start_of(v->memory) && v->size == size_of(v->memory)) continue;
        JSValue old = v->buffer;
        *v = s->views[--s->view_count];
        i--;
        JS_DetachArrayBuffer(ctx, old);
        JS_FreeValue(ctx, old);
    }
}

static JSValue buffer_of(JSContext *ctx, struct Store *s, IM3Memory memory) {
    settle(ctx, s);
    for (uint32_t i = 0; i < s->view_count; i++) if (s->views[i].memory == memory) return JS_DupValue(ctx, s->views[i].buffer);
    struct View *more = realloc(s->views, (s->view_count + 1) * sizeof *more);
    if (!more) return JS_ThrowOutOfMemory(ctx);
    s->views = more;
    s->users++;
    JSValue buffer = JS_NewArrayBuffer(ctx, start_of(memory), size_of(memory), 0, no_longer, s, false);
    if (JS_IsException(buffer)) { s->users--; return buffer; }
    JS_PinArrayBuffer(ctx, buffer);
    s->views[s->view_count++] = (struct View){ memory, start_of(memory), size_of(memory), JS_DupValue(ctx, buffer) };
    return buffer;
}

/* --- Values */
static uint32_t number_of(IM3Module instance) { return (uint32_t)atoi(m3_GetModuleName(instance)); }

static JSValue name_function(JSContext *ctx, IM3Function f) {
    return JS_NewFloat64(ctx, f ? number_of(f->module) * FUNCTIONS + (double)(f - f->module->functions) + 1 : 0);
}

static int find_function(JSContext *ctx, struct Store *s, IM3Function *out, JSValueConst value) {
    double number;
    *out = NULL;
    if (JS_ToFloat64(ctx, &number, value)) return -1;
    if (number == 0) return 0;
    const double instance = number >= 1 && number < FUNCTIONS * 4294967296.0 ? (double)(uint64_t)((number - 1) / FUNCTIONS) : -1, index = number - 1 - instance * FUNCTIONS;
    if (instance < 0 || instance >= s->count || !s->instances[(uint32_t)instance] || index >= s->instances[(uint32_t)instance]->numFunctions) { JS_ThrowTypeError(ctx, "wasm: no such function"); return -1; }
    *out = &s->instances[(uint32_t)instance]->functions[(uint32_t)index];
    return 0;
}

static int to_wasm(JSContext *ctx, struct Store *s, m3type_t type, void *out, JSValueConst value) {
    double number;
    IM3Function function;
    *(uint64_t *)out = 0;
    switch (BaseTypeOf(type)) {
    case c_m3Type_i32: return JS_ToInt32(ctx, out, value);
    case c_m3Type_i64: return JS_ToBigInt64(ctx, out, value);
    case c_m3Type_f32: if (JS_ToFloat64(ctx, &number, value)) return -1; *(float *)out = (float)number; return 0;
    case c_m3Type_f64: return JS_ToFloat64(ctx, out, value);
    case c_m3Type_funcref: if (find_function(ctx, s, &function, value)) return -1; *(void **)out = function; return 0;
    case c_m3Type_externref: if (JS_ToFloat64(ctx, &number, value)) return -1; *(uintptr_t *)out = (uintptr_t)number; return 0;
    default: JS_ThrowTypeError(ctx, "type incompatibility when transforming from/to JS"); return -1;
    }
}

static JSValue to_script(JSContext *ctx, m3type_t type, const void *from) {
    switch (BaseTypeOf(type)) {
    case c_m3Type_i32: return JS_NewInt32(ctx, *(const int32_t *)from);
    case c_m3Type_i64: return JS_NewBigInt64(ctx, *(const int64_t *)from);
    case c_m3Type_f32: return JS_NewFloat64(ctx, *(const float *)from);
    case c_m3Type_f64: return JS_NewFloat64(ctx, *(const double *)from);
    case c_m3Type_funcref: return name_function(ctx, *(IM3Function const *)from);
    case c_m3Type_externref: return JS_NewFloat64(ctx, (double)*(const uintptr_t *)from);
    default: return JS_ThrowTypeError(ctx, "type incompatibility when transforming from/to JS");
    }
}

/* --- Out to a script, and into WebAssembly */
static const void *ask_script(IM3Runtime runtime, IM3ImportContext about, uint64_t *sp, void *mem) {
    (void)mem;
    struct Store *s = m3_GetUserData(runtime);
    JSContext *ctx = s->ctx;
    IM3Function f = about->function;
    const uint32_t results = f->funcType->numRets, count = f->funcType->numArgs;
    settle(ctx, s);
    JSValue args = JS_NewArray(ctx);
    for (uint32_t i = 0; i < count; i++) {
        JSValue one = to_script(ctx, f->funcType->types[results + i], sp + results + i);
        if (JS_IsException(one)) { JS_FreeValue(ctx, args); return in_script; }
        JS_SetPropertyUint32(ctx, args, i, one);
    }
    JSValue given[3] = { JS_NewUint32(ctx, number_of(f->module)), JS_NewUint32(ctx, (uint32_t)(f - f->module->functions)), args };
    JSValue got = JS_Call(ctx, s->host, JS_UNDEFINED, 3, (JSValueConst *)given);
    JS_FreeValue(ctx, args);
    if (JS_IsException(got)) return in_script;
    const void *out = m3Err_none;
    for (uint32_t i = 0; i < results && !out; i++) {
        JSValue one = results == 1 ? JS_DupValue(ctx, got) : JS_GetPropertyUint32(ctx, got, i);
        uint64_t value;
        if (JS_IsException(one) || to_wasm(ctx, s, f->funcType->types[i], &value, one)) out = in_script;
        else sp[i] = value;
        JS_FreeValue(ctx, one);
    }
    JS_FreeValue(ctx, got);
    return out;
}

/* Runs something with `host` to ask, and puts back who was asked before: WebAssembly and scripts can call each other in turns. */
#define WITH_HOST(s, c, h, run) do { \
    JSContext *before_ctx = (s)->ctx; JSValueConst before_host = (s)->host; \
    (s)->ctx = (c); (s)->host = (h); (s)->users++; \
    if (!before_ctx) (s)->runtime->gasRemaining = REFILL; \
    run; \
    (s)->ctx = before_ctx; (s)->host = before_host; \
} while (0)

static JSValue call_function(JSContext *ctx, struct Store *s, JSValueConst which, JSValueConst given, JSValueConst host) {
    IM3Function f;
    if (find_function(ctx, s, &f, which)) return JS_EXCEPTION;
    if (!f) return JS_ThrowTypeError(ctx, "wasm: no function");
    const IM3FuncType type = f->funcType;
    const uint32_t count = type->numArgs, results = type->numRets, most = count > results ? count : results;
    uint64_t few[16], *values = most > 16 ? malloc(most * sizeof *values) : few;
    const void *fewer[16], **at = most > 16 ? malloc(most * sizeof *at) : fewer;
    JSValue out = JS_EXCEPTION;
    if (!values || !at) { JS_ThrowOutOfMemory(ctx); goto done; }
    for (uint32_t i = 0; i < count; i++) {
        JSValue one = JS_GetPropertyUint32(ctx, given, i);
        const int is_bad = JS_IsException(one) || to_wasm(ctx, s, type->types[results + i], &values[i], one);
        JS_FreeValue(ctx, one);
        if (is_bad) goto done;
    }
    for (uint32_t i = 0; i < most; i++) at[i] = &values[i];
    M3Result result = m3Err_none;
    WITH_HOST(s, ctx, host, {
        if (!f->compiled) result = CompileFunction(f);
        if (!result) result = m3_Call(f, count, at);
        if (!result && results) { memset(values, 0, results * sizeof *values); result = m3_GetResults(f, results, at); }
    });
    settle(ctx, s);
    if (result) out = wrong(ctx, s, "run", result);
    else if (results == 0) out = JS_UNDEFINED;
    else if (results == 1) out = to_script(ctx, type->types[0], &values[0]);
    else {
        out = JS_NewArray(ctx);
        for (uint32_t i = 0; i < results; i++) JS_SetPropertyUint32(ctx, out, i, to_script(ctx, type->types[i], &values[i]));
    }
    leave(s);
done:
    if (values != few) free(values);
    if (at != fewer) free(at);
    return out;
}

static cstr_t own_copy(const char *text) {
    const size_t size = strlen(text) + 1;
    char *out = m3_Malloc("name", size);
    if (out) memcpy(out, text, size);
    return out;
}

/* --- A new instance. `links` has, for each import: `[instance, name]` of what it stands for, a value for a global, or nothing
 * for a function of the script. */
static int rename_import(JSContext *ctx, M3ImportInfo *import, JSValueConst link, uint32_t at) {
    char own[24];
    const char *name = NULL;
    uint32_t instance = 0;
    const int is_link = JS_IsArray(link);
    if (is_link) {
        JSValue one = JS_GetPropertyUint32(ctx, link, 0), two = JS_GetPropertyUint32(ctx, link, 1);
        const int is_bad = JS_ToUint32(ctx, &instance, one) || !(name = JS_ToCString(ctx, two));
        JS_FreeValue(ctx, one);
        JS_FreeValue(ctx, two);
        if (is_bad) return -1;
    }
    FreeImportInfo(import);
    snprintf(own, sizeof own, is_link ? "%u" : "script", instance);
    import->moduleUtf8 = own_copy(own);
    if (!is_link) snprintf(own, sizeof own, "%u", at);
    import->fieldUtf8 = own_copy(is_link ? name : own);
    if (name) JS_FreeCString(ctx, name);
    if (import->moduleUtf8 && import->fieldUtf8) return 0;
    JS_ThrowOutOfMemory(ctx);
    return -1;
}

static JSValue link_of(JSContext *ctx, JSValueConst links, const char *kind, uint32_t at) {
    JSValue all = JS_GetPropertyStr(ctx, links, kind);
    if (!JS_IsArray(all)) { JS_FreeValue(ctx, all); return JS_UNDEFINED; }
    JSValue one = JS_GetPropertyUint32(ctx, all, at);
    JS_FreeValue(ctx, all);
    return one;
}

static IM3Module parse(JSContext *ctx, struct Store *s, JSValueConst code) {
    size_t size;
    const uint8_t *bytes = JS_GetUint8Array(ctx, &size, code);
    if (!bytes && size) return NULL;
    IM3Module *instances = realloc(s->instances, (s->count + 1) * sizeof *instances);
    if (instances) s->instances = instances;
    uint8_t **codes = realloc(s->codes, (s->count + 1) * sizeof *codes), *own = malloc(size + 16);
    if (codes) s->codes = codes;
    if (!instances || !codes || !own) { free(own); JS_ThrowOutOfMemory(ctx); return NULL; }
    memcpy(own, bytes, size);
    IM3Module made = NULL;
    const M3Result result = size > UINT32_MAX ? "too big" : m3_ParseModule(s->environment, &made, own, (uint32_t)size);
    if (result) { free(own); wrong(ctx, s, "compile", result); return NULL; }
    snprintf((char *)own + size, 16, "%u", s->count);
    m3_SetModuleName(made, (char *)own + size);
    s->codes[s->count] = own;
    s->instances[s->count++] = made;
    return made;
}

static JSValue instantiate(JSContext *ctx, struct Store *s, JSValueConst code, JSValueConst links, JSValueConst host) {
    const uint32_t number = s->count;
    IM3Module m = parse(ctx, s, code);
    if (!m) return JS_EXCEPTION;
    int is_bad = 0;
    for (uint32_t i = 0; i < m->numFunctions && !is_bad; i++) {
        IM3Function f = &m->functions[i];
        if (!f->import.moduleUtf8) continue;
        if (f->numNames && f->names[0] == f->import.fieldUtf8) f->numNames = 0; /* an import's name is also its own */
        is_bad = rename_import(ctx, &f->import, JS_UNDEFINED, i);
    }
    for (uint32_t i = 0, at = 0; i < m->numMemories && !is_bad; i++) {
        if (!m->memories[i]->imported) continue;
        JSValue link = link_of(ctx, links, "memory", at++);
        is_bad = rename_import(ctx, &m->memories[i]->import, link, i);
        JS_FreeValue(ctx, link);
    }
    for (uint32_t i = 0, at = 0; i < m->numTables && !is_bad; i++) {
        if (!m->tables[i]->imported) continue;
        JSValue link = link_of(ctx, links, "table", at++);
        is_bad = rename_import(ctx, &m->tables[i]->import, link, i);
        JS_FreeValue(ctx, link);
    }
    for (uint32_t i = 0, at = 0; i < m->numGlobals && !is_bad; i++) {
        IM3Global g = &m->globals[i];
        if (!g->imported) continue;
        JSValue link = link_of(ctx, links, "global", at++);
        is_bad = rename_import(ctx, &g->import, link, i) || (!JS_IsArray(link) && to_wasm(ctx, s, g->type, &g->i64Value, link));
        JS_FreeValue(ctx, link);
    }
    if (is_bad) { m3_FreeModule(m); s->instances[number] = NULL; return JS_EXCEPTION; }
    M3Result result;
    const char *kind = "link";
    WITH_HOST(s, ctx, host, {
        result = m3_LoadModule(s->runtime, m);
        if (result && (!strncmp(result, "[trap]", 6) || strstr(result, "out of bounds"))) kind = "load";
        for (uint32_t i = 0; i < m->numFunctions && !result; i++)
            if (m->functions[i].import.moduleUtf8) result = CompileRawFunction(m, &m->functions[i], ask_script, s);
        if (!result) { kind = "compile"; result = m3_CompileModule(m); }
        if (!result) { kind = "run"; result = m3_RunStart(m); }
    });
    settle(ctx, s);
    JSValue out = result ? wrong(ctx, s, kind, result) : JS_NewUint32(ctx, number);
    leave(s);
    return out;
}

/* Whether it's sound, without running any of it. */
static JSValue check(JSContext *ctx, JSValueConst code) {
    struct Store *s = new_store();
    if (!s) return JS_ThrowOutOfMemory(ctx);
    JSValue out = JS_UNDEFINED;
    IM3Module m = parse(ctx, s, code);
    if (!m) out = JS_EXCEPTION;
    else {
        /* Code that isn't there yet can't be looked at, and what its data would do is for when it runs. */
        m->runtime = s->runtime;
        M3Result result = m3_CompileModule(m);
        if (result) out = wrong(ctx, s, "compile", result);
        m->runtime = NULL;
        m3_FreeModule(m);
        s->instances[0] = NULL;
    }
    leave(s);
    return out;
}

/* --- What an instance exports */
static const M3Export *exported(JSContext *ctx, struct Store *s, IM3Module *instance, JSValueConst which, JSValueConst at) {
    uint32_t number;
    uint32_t index;
    if (JS_ToUint32(ctx, &number, which) || JS_ToUint32(ctx, &index, at)) return NULL;
    if (number >= s->count || !s->instances[number] || index >= s->instances[number]->numExports) { JS_ThrowTypeError(ctx, "wasm: no such export"); return NULL; }
    *instance = s->instances[number];
    return &(*instance)->exports[index];
}

static JSValue table_do(JSContext *ctx, struct Store *s, IM3Table table, const char *what, int argc, JSValueConst *argv) {
    uint32_t at = 0;
    uint64_t value = 0;
    if (!strcmp(what, "size")) return JS_NewUint32(ctx, table->size);
    if (argc < 1 || JS_ToUint32(ctx, &at, argv[0])) return JS_EXCEPTION;
    if (!strcmp(what, "get")) {
        if (at >= table->size) return JS_NULL;
        return to_script(ctx, table->type, &table->elements[at]);
    }
    if (argc < 2 || to_wasm(ctx, s, table->type, &value, argv[1])) return JS_EXCEPTION;
    if (!strcmp(what, "set")) {
        if (at >= table->size) return JS_FALSE;
        table->elements[at] = (void *)(uintptr_t)value;
        return JS_TRUE;
    }
    const uint32_t size = table->size, most = table->hasMax ? table->maxSize : d_m3MaxSaneTableSize;
    if (size > most || at > most - size) return JS_FALSE;
    if (at) {
        void **elements = m3_ReallocArray(void *, table->elements, (size_t)size + at, size);
        if (!elements) return JS_ThrowOutOfMemory(ctx);
        table->elements = elements;
        for (uint32_t i = size; i < size + at; i++) elements[i] = (void *)(uintptr_t)value;
        table->size = size + at;
        s->runtime->tableElementsUsed += at;
    }
    return JS_NewUint32(ctx, size);
}

static JSValue about_export(JSContext *ctx, struct Store *s, const char *what, int argc, JSValueConst *argv) {
    IM3Module m;
    const M3Export *e = argc < 2 ? NULL : exported(ctx, s, &m, argv[0], argv[1]);
    if (!e) return JS_EXCEPTION;
    if (!strcmp(what, "function") && e->kind == d_externalKind_function) return name_function(ctx, &m->functions[e->index]);
    if (e->kind == d_externalKind_memory) {
        IM3Memory memory = m->memories[e->index];
        if (!strcmp(what, "buffer")) return buffer_of(ctx, s, memory);
        if (!strcmp(what, "grow memory")) {
            uint32_t more;
            if (argc < 3 || JS_ToUint32(ctx, &more, argv[2])) return JS_EXCEPTION;
            const uint64_t pages = memory->numPages, size = (pages + more) * memory->pageSize;
            if (size > MOST_MEMORY || ResizeMemory(s->runtime, memory, pages + more)) return JS_FALSE;
            /* A buffer is let go even if nothing was added. */
            for (uint32_t i = 0; i < s->view_count; i++) if (s->views[i].memory == memory) s->views[i].at = NULL;
            if (size == 0) for (uint32_t i = 0; i < s->view_count; i++) if (s->views[i].memory == memory) s->views[i].size = 1;
            settle(ctx, s);
            return JS_NewInt64(ctx, (int64_t)pages);
        }
    }
    if (e->kind == d_externalKind_table) return table_do(ctx, s, m->tables[e->index], what, argc - 2, argv + 2);
    if (e->kind == d_externalKind_global) {
        IM3Global g = &m->globals[e->index];
        if (g->resolved) g = g->resolved;
        if (!strcmp(what, "value")) return to_script(ctx, g->type, &g->i64Value);
        uint64_t value;
        if (!strcmp(what, "set value")) {
            if (argc < 3 || to_wasm(ctx, s, g->type, &value, argv[2])) return JS_EXCEPTION;
            g->i64Value = (int64_t)value;
            return JS_UNDEFINED;
        }
    }
    return JS_ThrowTypeError(ctx, "wasm: not that kind of export");
}

JSValue serum_js_wasm(JSContext *ctx, int argc, JSValueConst *argv) {
    const char *what = argc > 1 ? JS_ToCString(ctx, argv[1]) : NULL;
    if (!what) return argc > 1 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "wasm: nothing given");
    JSValue out = JS_EXCEPTION;
    if (!strcmp(what, "store")) {
        struct Store *s = new_store();
        if (!s) out = JS_ThrowOutOfMemory(ctx);
        else {
            out = JS_NewObjectClass(ctx, store_class);
            if (JS_IsException(out)) leave(s); else JS_SetOpaque(out, s);
        }
    } else if (argc < 3) JS_ThrowTypeError(ctx, "wasm: nothing given");
    else if (!strcmp(what, "check")) out = check(ctx, argv[2]);
    else {
        struct Store *s = JS_GetOpaque2(ctx, argv[2], store_class);
        if (!s) out = JS_EXCEPTION;
        else if (!strcmp(what, "count")) out = JS_NewUint32(ctx, s->count);
        else if (!strcmp(what, "instance")) out = argc < 6 ? JS_ThrowTypeError(ctx, "wasm: nothing given") : instantiate(ctx, s, argv[3], argv[4], argv[5]);
        else if (!strcmp(what, "call")) out = argc < 6 ? JS_ThrowTypeError(ctx, "wasm: nothing given") : call_function(ctx, s, argv[3], argv[4], argv[5]);
        else out = about_export(ctx, s, what, argc - 3, argv + 3);
    }
    JS_FreeCString(ctx, what);
    return out;
}
