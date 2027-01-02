/* `__sys("zip", ...)`: what's under Serum's own `node:zlib` (node_zip.blood). zlib does the work, and for reading also
 * Brotli and Zstandard. The steps are those of Node's src/node_zlib.cc. */
#include "quickjs.h"
#include <limits.h>
#include <stdlib.h>
#include <string.h>
#define ZLIB_CONST
#include "zlib.h"
#include "brotli/decode.h"
#define ZSTD_STATIC_LINKING_ONLY
#include "zstd.h"
#include "zstd_errors.h"

enum { DEFLATE = 1, INFLATE, GZIP, GUNZIP, DEFLATERAW, INFLATERAW, UNZIP, BROTLI_DECODE, ZSTD_DECOMPRESS = 11 };

struct Zip {
    z_stream stream;
    BrotliDecoderState *brotli;
    ZSTD_DCtx *zstd;
    unsigned char *dictionary;
    size_t dictionary_size;
    int mode;      /* changes once `UNZIP` knows what it reads; 0 when closed */
    int asked;     /* the mode asked for */
    int is_ready;  /* `stream` was set up */
    int known;     /* bytes of gzip's mark seen by `UNZIP` */
    int is_over;   /* Zstandard: what was begun came to its end */
    int is_strict; /* what follows the end is refused */
    int brotli_ways; /* 1: keeps its window's size, 2: reads large windows */
};

/* The same in every runtime, because each one asks for it first. */
static _Atomic JSClassID zip_class;

static void done(struct Zip *z) {
    if (z->is_ready) (z->asked == DEFLATE || z->asked == GZIP || z->asked == DEFLATERAW) ? deflateEnd(&z->stream) : inflateEnd(&z->stream);
    if (z->brotli) BrotliDecoderDestroyInstance(z->brotli);
    if (z->zstd) ZSTD_freeDCtx(z->zstd);
    free(z->dictionary);
    memset(z, 0, sizeof *z);
}

static void forget(JSRuntime *rt, JSValueConst value) {
    (void)rt;
    struct Zip *z = JS_GetOpaque(value, zip_class);
    if (!z) return;
    done(z);
    free(z);
}

static const JSClassDef zip_def = { "Zip", .finalizer = forget };

int serum_js_zip_begin(JSContext *ctx) {
    JSRuntime *rt = JS_GetRuntime(ctx);
    JSClassID mine = 0;
    JS_NewClassID(rt, &mine);
    zip_class = mine;
    return JS_NewClass(rt, mine, &zip_def);
}

static const char *name_of(int error) {
    switch (error) {
    case Z_NEED_DICT: return "Z_NEED_DICT";
    case Z_ERRNO: return "Z_ERRNO";
    case Z_STREAM_ERROR: return "Z_STREAM_ERROR";
    case Z_DATA_ERROR: return "Z_DATA_ERROR";
    case Z_MEM_ERROR: return "Z_MEM_ERROR";
    case Z_BUF_ERROR: return "Z_BUF_ERROR";
    case Z_VERSION_ERROR: return "Z_VERSION_ERROR";
    default: return "Z_OK";
    }
}

/* [room left, input left] and, when it went wrong, what, its number and its name. */
static JSValue answer(JSContext *ctx, size_t room, size_t left, const char *what, int number, const char *name) {
    JSValue out = JS_NewArray(ctx);
    JS_SetPropertyUint32(ctx, out, 0, JS_NewInt64(ctx, (int64_t)room));
    JS_SetPropertyUint32(ctx, out, 1, JS_NewInt64(ctx, (int64_t)left));
    if (what) {
        JS_SetPropertyUint32(ctx, out, 2, JS_NewString(ctx, what));
        JS_SetPropertyUint32(ctx, out, 3, JS_NewInt32(ctx, number));
        JS_SetPropertyUint32(ctx, out, 4, JS_NewString(ctx, name));
    }
    return out;
}

static JSValue failed(JSContext *ctx, struct Zip *z, const char *usual, int error) {
    return answer(ctx, z->stream.avail_out, z->stream.avail_in, z->stream.msg ? z->stream.msg : usual, error, name_of(error));
}

static int open_brotli(struct Zip *z) {
    if (z->brotli) BrotliDecoderDestroyInstance(z->brotli);
    z->brotli = BrotliDecoderCreateInstance(NULL, NULL, NULL);
    if (!z->brotli) return Z_MEM_ERROR;
    if (z->brotli_ways & 1) BrotliDecoderSetParameter(z->brotli, BROTLI_DECODER_PARAM_DISABLE_RING_BUFFER_REALLOCATION, 1);
    if (z->brotli_ways & 2) BrotliDecoderSetParameter(z->brotli, BROTLI_DECODER_PARAM_LARGE_WINDOW, 1);
    if (z->dictionary) BrotliDecoderAttachDictionary(z->brotli, BROTLI_SHARED_DICTIONARY_RAW, z->dictionary_size, z->dictionary);
    return Z_OK;
}

static int use_dictionary(struct Zip *z) {
    if (!z->dictionary) return Z_OK;
    if (z->mode == DEFLATE || z->mode == DEFLATERAW) return deflateSetDictionary(&z->stream, z->dictionary, (uInt)z->dictionary_size);
    if (z->mode == INFLATERAW) return inflateSetDictionary(&z->stream, z->dictionary, (uInt)z->dictionary_size);
    return Z_OK;
}

/* Starts again with the same settings. */
static JSValue again(JSContext *ctx, struct Zip *z) {
    int error = Z_OK;
    if (z->brotli) {
        error = open_brotli(z);
    } else if (z->zstd) {
        ZSTD_DCtx_reset(z->zstd, ZSTD_reset_session_only);
        z->is_over = 0;
    } else {
        z->mode = z->asked;
        z->known = 0;
        error = z->mode == DEFLATE || z->mode == GZIP || z->mode == DEFLATERAW ? deflateReset(&z->stream) : inflateReset(&z->stream);
        if (error == Z_OK) error = use_dictionary(z);
    }
    return error == Z_OK ? answer(ctx, 0, 0, NULL, 0, NULL) : failed(ctx, z, "Failed to reset stream", error);
}

/* Whether another piece of Zstandard begins here, or one to skip. */
static int another(const ZSTD_inBuffer *in) {
    const unsigned char *b = (const unsigned char *)in->src + in->pos;
    if (in->size - in->pos < 4) return 0;
    return (b[0] == 0x28 && b[1] == 0xb5 && b[2] == 0x2f && b[3] == 0xfd) || ((b[0] & 0xf0) == 0x50 && b[1] == 0x2a && b[2] == 0x4d && b[3] == 0x18);
}

static void step(struct Zip *z, int flush, int *error) {
    z_stream *s = &z->stream;
    if (z->mode == UNZIP && s->avail_in > 0) {
        if (z->known == 0) {
            if (*s->next_in == 0x1f) {
                z->known = 1;
                /* The second byte comes with the next piece. zlib's own look at the head covers both. */
                if (s->avail_in > 1) z->mode = s->next_in[1] == 0x8b ? GUNZIP : INFLATE;
            } else {
                z->mode = INFLATE;
            }
        } else {
            z->mode = *s->next_in == 0x8b ? GUNZIP : INFLATE;
        }
    }
    if (z->mode == DEFLATE || z->mode == GZIP || z->mode == DEFLATERAW) {
        *error = deflate(s, flush);
        return;
    }
    *error = inflate(s, flush);
    if (z->mode != INFLATERAW && *error == Z_NEED_DICT && z->dictionary) {
        *error = inflateSetDictionary(s, z->dictionary, (uInt)z->dictionary_size);
        if (*error == Z_OK) *error = inflate(s, flush);
        else if (*error == Z_DATA_ERROR) *error = Z_NEED_DICT;
    }
    /* A file may hold several, one after the other. Zeros after the last are filling. */
    while (s->avail_in > 0 && z->mode == GUNZIP && !z->is_strict && *error == Z_STREAM_END && *s->next_in != 0) {
        inflateReset(s);
        *error = inflate(s, flush);
    }
}

/* ("zip", "write", zip, flush, in, from, count, out, at, room) */
static JSValue write_some(JSContext *ctx, struct Zip *z, int argc, JSValueConst *argv) {
    int32_t flush = 0;
    int64_t from = 0, count = 0, at = 0, room = 0;
    size_t in_size = 0, out_size = 0;
    if (argc < 10 || JS_ToInt32(ctx, &flush, argv[3]) || JS_ToInt64(ctx, &from, argv[5]) || JS_ToInt64(ctx, &count, argv[6]) ||
        JS_ToInt64(ctx, &at, argv[8]) || JS_ToInt64(ctx, &room, argv[9]))
        return JS_EXCEPTION;
    /* Asked for after all numbers: turning one into a number can run a script that takes the bytes away. */
    uint8_t *in = JS_GetUint8Array(ctx, &in_size, argv[4]);
    if (!in) return JS_EXCEPTION;
    uint8_t *out = JS_GetUint8Array(ctx, &out_size, argv[7]);
    if (!out) return JS_EXCEPTION;
    if (from < 0 || count < 0 || (uint64_t)from > in_size || (uint64_t)count > in_size - (uint64_t)from || count > UINT_MAX ||
        at < 0 || room < 0 || (uint64_t)at > out_size || (uint64_t)room > out_size - (uint64_t)at || room > UINT_MAX)
        return JS_ThrowRangeError(ctx, "zip: outside its bytes");
    if (!z->mode) return JS_ThrowTypeError(ctx, "zip: closed");

    if (z->brotli) {
        const uint8_t *next_in = in + from;
        uint8_t *next_out = out + at;
        size_t left = (size_t)count, space = (size_t)room;
        const BrotliDecoderResult got = BrotliDecoderDecompressStream(z->brotli, &left, &next_in, &space, &next_out, NULL);
        if (got == BROTLI_DECODER_RESULT_ERROR) {
            const int why = BrotliDecoderGetErrorCode(z->brotli);
            char name[96] = "ERR_";
            strncat(name, BrotliDecoderErrorString(why), sizeof name - strlen(name) - 1);
            return answer(ctx, space, left, "Decompression failed", why, name);
        }
        if (flush == 2 && got == BROTLI_DECODER_RESULT_NEEDS_MORE_INPUT)
            return answer(ctx, space, left, "unexpected end of file", Z_BUF_ERROR, "Z_BUF_ERROR");
        return answer(ctx, space, left, NULL, 0, NULL);
    }
    if (z->zstd) {
        ZSTD_inBuffer input = { in + from, (size_t)count, 0 };
        ZSTD_outBuffer output = { out + at, (size_t)room, 0 };
        size_t got = z->is_over ? 0 : 1;
        /* Several may follow each other, as with gzip. Anything else behind the end is left alone. */
        while (!z->is_over || (count > 0 && from == 0 && input.pos == 0) || another(&input)) {
            got = ZSTD_decompressStream(z->zstd, &output, &input);
            z->is_over = got == 0;
            if (got != 0 || output.pos == output.size) break;
        }
        if (ZSTD_isError(got)) {
            const ZSTD_ErrorCode why = ZSTD_getErrorCode(got);
            return answer(ctx, output.size - output.pos, input.size - input.pos, ZSTD_getErrorString(why), (int)why, "");
        }
        if (flush == 2 && got != 0 && output.pos < output.size)
            return answer(ctx, output.size - output.pos, 0, "unexpected end of file", Z_BUF_ERROR, "Z_BUF_ERROR");
        return answer(ctx, output.size - output.pos, input.size - input.pos, NULL, 0, NULL);
    }

    int error = Z_OK;
    z->stream.next_in = in + from;
    z->stream.avail_in = (uInt)count;
    z->stream.next_out = out + at;
    z->stream.avail_out = (uInt)room;
    step(z, flush, &error);
    z->stream.next_in = NULL;
    z->stream.next_out = NULL;
    switch (error) {
    case Z_OK:
    case Z_BUF_ERROR:
        if (z->stream.avail_out != 0 && flush == Z_FINISH) return failed(ctx, z, "unexpected end of file", Z_BUF_ERROR);
        break;
    case Z_STREAM_END:
        break;
    case Z_NEED_DICT:
        return failed(ctx, z, z->dictionary ? "Bad dictionary" : "Missing dictionary", error);
    default:
        return failed(ctx, z, "Zlib error", error);
    }
    return answer(ctx, z->stream.avail_out, z->stream.avail_in, NULL, 0, NULL);
}

/* ("zip", "open", mode, level, window bits, memory level, strategy, dictionary, refuse what follows the end); for Zstandard `level` is the largest window. */
static JSValue open_one(JSContext *ctx, int argc, JSValueConst *argv) {
    int32_t mode = 0, level = 0, bits = 0, memory = 0, strategy = 0;
    if (argc < 8 || JS_ToInt32(ctx, &mode, argv[2]) || JS_ToInt32(ctx, &level, argv[3]) || JS_ToInt32(ctx, &bits, argv[4]) ||
        JS_ToInt32(ctx, &memory, argv[5]) || JS_ToInt32(ctx, &strategy, argv[6]))
        return JS_EXCEPTION;
    size_t size = 0;
    uint8_t *bytes = NULL;
    if (!JS_IsUndefined(argv[7]) && !(bytes = JS_GetUint8Array(ctx, &size, argv[7]))) return JS_EXCEPTION;
    struct Zip *z = calloc(1, sizeof *z);
    if (!z) return JS_ThrowOutOfMemory(ctx);
    if (bytes) {
        if (size > UINT_MAX || !(z->dictionary = malloc(size ? size : 1))) { free(z); return JS_ThrowOutOfMemory(ctx); }
        memcpy(z->dictionary, bytes, size);
        z->dictionary_size = size;
    }
    z->mode = z->asked = mode;
    z->is_strict = argc > 8 && JS_ToBool(ctx, argv[8]);
    int error = Z_OK;
    switch (mode) {
    case BROTLI_DECODE:
        z->brotli_ways = level;
        error = open_brotli(z);
        break;
    case ZSTD_DECOMPRESS:
        z->zstd = ZSTD_createDCtx();
        if (!z->zstd) error = Z_MEM_ERROR;
        else {
            if (level && ZSTD_isError(ZSTD_DCtx_setParameter(z->zstd, ZSTD_d_windowLogMax, level))) error = Z_STREAM_ERROR;
            if (bytes && ZSTD_isError(ZSTD_DCtx_loadDictionary(z->zstd, z->dictionary, z->dictionary_size))) error = Z_DATA_ERROR;
        }
        break;
    case DEFLATE: case GZIP: case DEFLATERAW:
        if (mode == GZIP) bits += 16;
        /* zlib can't do 8 without a head, so 9, as in Node. */
        if (mode == DEFLATERAW) bits = -(bits == 8 ? 9 : bits);
        error = deflateInit2(&z->stream, level, Z_DEFLATED, bits, memory, strategy);
        z->is_ready = error == Z_OK;
        break;
    case INFLATE: case GUNZIP: case UNZIP: case INFLATERAW:
        error = inflateInit2(&z->stream, mode == GUNZIP ? bits + 16 : mode == UNZIP ? bits + 32 : mode == INFLATERAW ? -bits : bits);
        z->is_ready = error == Z_OK;
        break;
    default:
        error = Z_STREAM_ERROR;
    }
    if (error == Z_OK && z->is_ready) error = use_dictionary(z);
    if (error != Z_OK) {
        done(z);
        free(z);
        return JS_Throw(ctx, JS_NewString(ctx, name_of(error)));
    }
    JSValue made = JS_NewObjectClass(ctx, (int)zip_class);
    if (JS_IsException(made)) { done(z); free(z); return made; }
    JS_SetOpaque(made, z);
    return made;
}

JSValue serum_js_zip(JSContext *ctx, int argc, JSValueConst *argv) {
    const char *what = argc > 1 ? JS_ToCString(ctx, argv[1]) : NULL;
    if (!what) return JS_EXCEPTION;
    char word[8];
    strncpy(word, what, sizeof word - 1);
    word[sizeof word - 1] = 0;
    JS_FreeCString(ctx, what);
    if (!strcmp(word, "open")) return open_one(ctx, argc, argv);
    if (!strcmp(word, "crc32")) {
        uint32_t start = 0;
        size_t size = 0;
        if (argc < 4 || JS_ToUint32(ctx, &start, argv[3])) return JS_EXCEPTION;
        uint8_t *bytes = JS_GetUint8Array(ctx, &size, argv[2]);
        return bytes ? JS_NewUint32(ctx, (uint32_t)crc32_z(start, bytes, size)) : JS_EXCEPTION;
    }
    struct Zip *z = argc > 2 ? JS_GetOpaque2(ctx, argv[2], zip_class) : NULL;
    if (!z) return argc > 2 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "zip: nothing given");
    if (!strcmp(word, "write")) return write_some(ctx, z, argc, argv);
    if (!strcmp(word, "close")) {
        done(z);
        return JS_UNDEFINED;
    }
    if (!z->mode) return JS_ThrowTypeError(ctx, "zip: closed");
    if (!strcmp(word, "reset")) return again(ctx, z);
    if (!strcmp(word, "params")) {
        int32_t level = 0, strategy = 0;
        if (argc < 5 || JS_ToInt32(ctx, &level, argv[3]) || JS_ToInt32(ctx, &strategy, argv[4])) return JS_EXCEPTION;
        if (z->asked == DEFLATE || z->asked == GZIP || z->asked == DEFLATERAW) {
            /* Everything was written out before, so there's nothing that needs room here. */
            unsigned char none[64];
            z->stream.next_out = none;
            z->stream.avail_out = 0;
            z->stream.avail_in = 0;
            const int error = deflateParams(&z->stream, level, strategy);
            z->stream.next_out = NULL;
            if (error != Z_OK && error != Z_BUF_ERROR) return failed(ctx, z, "Failed to set parameters", error);
        }
        return answer(ctx, 0, 0, NULL, 0, NULL);
    }
    return JS_ThrowTypeError(ctx, "zip: unknown");
}
