/* `__sys("tls", ...)`: TLS under Serum's own `node:tls` (node_tls.blood), by AWS-LC, which `tls.awslc` links too. Nothing here
 * knows a socket: what came in is fed, what has to go out is taken. The steps are those of Node's src/crypto/crypto_tls.cc,
 * crypto_context.cc and crypto_x509.cc.
 *
 * Whether a certificate is good is asked by JavaScript once the handshake is done ("verdict"), as in Node, which decides
 * what follows. So the handshake itself never fails because of it. */
#include "quickjs.h"
#include <arpa/inet.h>
#include <limits.h>
#include <stdlib.h>
#include <string.h>
#include <openssl/bio.h>
#include <openssl/bn.h>
#include <openssl/digest.h>
#include <openssl/ec.h>
#include <openssl/ec_key.h>
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/mem.h>
#include <openssl/obj.h>
#include <openssl/pem.h>
#include <openssl/pkcs8.h>
#include <openssl/rsa.h>
#include <openssl/ssl.h>
#include <openssl/x509.h>
#include <openssl/x509v3.h>

#ifndef OPENSSL_IS_AWSLC
#error "serum_tls.c requires AWS-LC headers"
#endif

struct Context {
    SSL_CTX *ctx;
    int is_shared; /* its certificates to trust are those of others too, and may not be added to */
};

struct Tls {
    SSL *ssl;
    BIO *in, *out;        /* belong to `ssl` */
    int is_server;
    int waits;            /* the handshake stops until JavaScript chose a certificate */
    int has_chosen;
    int bad;              /* the first thing wrong with the other side's certificate */
    uint8_t *offered;     /* the protocols the client offered, as sent */
    size_t offered_size;
    uint8_t *mine;        /* the protocols this server speaks, as sent */
    size_t mine_size;
    int chosen_at;        /* where in `offered` the chosen one is; -1 is for `mine` to decide, -2 for none */
    uint8_t *sessions[4]; /* news for JavaScript */
    size_t session_sizes[4];
    int session_count;
    int wants_sessions;
    char *keys;           /* lines for the "keylog" event */
    int wants_keys;
    int is_resumable;     /* the client sent a ticket */
    int wants_status;     /* the client asked for an OCSP answer */
};

static _Atomic JSClassID context_class, store_class, tls_class;

static void tls_done(struct Tls *t) {
    if (t->ssl) SSL_free(t->ssl);
    for (int i = 0; i < t->session_count; i++) free(t->sessions[i]);
    free(t->offered);
    free(t->mine);
    free(t->keys);
    memset(t, 0, sizeof *t);
}

static void forget_tls(JSRuntime *rt, JSValueConst value) {
    (void)rt;
    struct Tls *t = JS_GetOpaque(value, tls_class);
    if (t) { tls_done(t); free(t); }
}

static void forget_context(JSRuntime *rt, JSValueConst value) {
    (void)rt;
    struct Context *c = JS_GetOpaque(value, context_class);
    if (c) { SSL_CTX_free(c->ctx); free(c); }
}

static void forget_store(JSRuntime *rt, JSValueConst value) {
    (void)rt;
    X509_STORE *s = JS_GetOpaque(value, store_class);
    if (s) X509_STORE_free(s);
}

static const JSClassDef context_def = { "TlsContext", .finalizer = forget_context };
static const JSClassDef store_def = { "TlsStore", .finalizer = forget_store };
static const JSClassDef tls_def = { "Tls", .finalizer = forget_tls };

static int begin(JSRuntime *rt, _Atomic JSClassID *at, const JSClassDef *def) {
    JSClassID mine = 0;
    JS_NewClassID(rt, &mine);
    *at = mine;
    return JS_NewClass(rt, mine, def);
}

int serum_js_tls_begin(JSContext *ctx) {
    JSRuntime *rt = JS_GetRuntime(ctx);
    if (begin(rt, &context_class, &context_def)) return -1;
    if (begin(rt, &store_class, &store_def)) return -1;
    return begin(rt, &tls_class, &tls_def);
}

/* --- What went wrong: [number, library, reason], for JavaScript to say as Node does. */
static JSValue wrong(JSContext *ctx, const char *usual) {
    const uint32_t error = ERR_peek_error();
    JSValue out = JS_NewArray(ctx);
    const char *why = error ? ERR_reason_error_string(error) : NULL;
    JS_SetPropertyUint32(ctx, out, 0, JS_NewInt32(ctx, error ? ERR_GET_REASON(error) : 0));
    JS_SetPropertyUint32(ctx, out, 1, JS_NewInt32(ctx, error ? ERR_GET_LIB(error) : 0));
    JS_SetPropertyUint32(ctx, out, 2, JS_NewString(ctx, why ? why : usual));
    const char *library = error ? ERR_lib_error_string(error) : NULL;
    JS_SetPropertyUint32(ctx, out, 3, JS_NewString(ctx, library ? library : ""));
    ERR_clear_error();
    return JS_Throw(ctx, out);
}

static JSValue bytes_of(JSContext *ctx, const void *bytes, size_t size) { return JS_NewArrayBufferCopy(ctx, bytes, size); }

/* What a BIO in memory holds, as text. */
static JSValue text_of(JSContext *ctx, BIO *bio) {
    const uint8_t *bytes = NULL;
    size_t size = 0;
    BIO_mem_contents(bio, &bytes, &size);
    JSValue out = JS_NewStringLen(ctx, (const char *)bytes, size);
    BIO_free(bio);
    return out;
}

/* --- Callbacks */
static int looked_at(int is_good, X509_STORE_CTX *checked) {
    if (!is_good) {
        SSL *ssl = X509_STORE_CTX_get_ex_data(checked, SSL_get_ex_data_X509_STORE_CTX_idx());
        struct Tls *t = ssl ? SSL_get_app_data(ssl) : NULL;
        if (!t) return 0;
        if (!t->bad) t->bad = X509_STORE_CTX_get_error(checked);
        if (!t->bad) t->bad = X509_V_ERR_UNSPECIFIED;
    }
    return 1;
}

static enum ssl_select_cert_result_t hello(const SSL_CLIENT_HELLO *said) {
    struct Tls *t = SSL_get_app_data(said->ssl);
    const uint8_t *bytes;
    size_t size;
    if (!t) return ssl_select_cert_success;
    free(t->offered);
    t->offered = NULL;
    t->offered_size = 0;
    if (SSL_early_callback_ctx_extension_get(said, TLSEXT_TYPE_application_layer_protocol_negotiation, &bytes, &size) && size > 2) {
        t->offered = malloc(size - 2);
        if (!t->offered) return ssl_select_cert_error;
        memcpy(t->offered, bytes + 2, size - 2);
        t->offered_size = size - 2;
    }
    t->is_resumable = SSL_early_callback_ctx_extension_get(said, TLSEXT_TYPE_session_ticket, &bytes, &size) && size > 0;
    t->wants_status = SSL_early_callback_ctx_extension_get(said, TLSEXT_TYPE_status_request, &bytes, &size);
    return ssl_select_cert_success;
}

static int choose_certificate(SSL *ssl, void *unused) {
    (void)unused;
    struct Tls *t = SSL_get_app_data(ssl);
    if (!t || !t->is_server || t->has_chosen) return 1;
    t->waits = 1;
    return -1;
}

static int choose_protocol(SSL *ssl, const uint8_t **out, uint8_t *out_size, const uint8_t *in, unsigned in_size, void *unused) {
    (void)unused;
    struct Tls *t = SSL_get_app_data(ssl);
    if (!t) return SSL_TLSEXT_ERR_NOACK;
    if (t->chosen_at >= 0) {
        if ((unsigned)t->chosen_at >= in_size || (unsigned)t->chosen_at + 1 + in[t->chosen_at] > in_size) return SSL_TLSEXT_ERR_ALERT_FATAL;
        *out = in + t->chosen_at + 1;
        *out_size = in[t->chosen_at];
        return SSL_TLSEXT_ERR_OK;
    }
    if (t->chosen_at == -2) return SSL_TLSEXT_ERR_ALERT_FATAL;
    if (!t->mine_size) return SSL_TLSEXT_ERR_NOACK;
    /* The server's order decides, and no protocol in common ends it. */
    for (size_t i = 0; i < t->mine_size; i += 1u + t->mine[i])
        for (unsigned j = 0; j < in_size; j += 1u + in[j])
            if (t->mine[i] == in[j] && i + 1 + t->mine[i] <= t->mine_size && j + 1 + in[j] <= in_size && !memcmp(t->mine + i, in + j, 1u + in[j])) {
                *out = in + j + 1;
                *out_size = in[j];
                return SSL_TLSEXT_ERR_OK;
            }
    return SSL_TLSEXT_ERR_ALERT_FATAL;
}

static int new_session(SSL *ssl, SSL_SESSION *session) {
    struct Tls *t = SSL_get_app_data(ssl);
    uint8_t *bytes = NULL;
    if (!t || t->is_server || !t->wants_sessions || t->session_count == 4) return 0;
    const int size = i2d_SSL_SESSION(session, NULL);
    if (size <= 0 || !(bytes = malloc((size_t)size))) return 0;
    uint8_t *at = bytes;
    i2d_SSL_SESSION(session, &at);
    t->sessions[t->session_count] = bytes;
    t->session_sizes[t->session_count++] = (size_t)size;
    return 0;
}

static void key_line(const SSL *ssl, const char *line) {
    struct Tls *t = SSL_get_app_data(ssl);
    if (!t || !t->wants_keys) return;
    const size_t had = t->keys ? strlen(t->keys) : 0, more = strlen(line);
    char *all = realloc(t->keys, had + more + 2);
    if (!all) return;
    memcpy(all + had, line, more);
    all[had + more] = '\n';
    all[had + more + 1] = 0;
    t->keys = all;
}

/* --- Contexts */
static X509_STORE *own_store(struct Context *c) {
    if (!c->is_shared) return SSL_CTX_get_cert_store(c->ctx);
    X509_STORE *mine = X509_STORE_new();
    if (!mine) return NULL;
    STACK_OF(X509_OBJECT) *all = X509_STORE_get0_objects(SSL_CTX_get_cert_store(c->ctx));
    for (size_t i = 0; i < sk_X509_OBJECT_num(all); i++) {
        X509 *one = X509_OBJECT_get0_X509(sk_X509_OBJECT_value(all, i));
        if (one && !X509_STORE_add_cert(mine, one)) { X509_STORE_free(mine); return NULL; }
    }
    SSL_CTX_set_cert_store(c->ctx, mine);
    c->is_shared = 0;
    return mine;
}

static int given_password(char *out, int size, int is_writing, void *password) {
    (void)is_writing;
    if (!password) return -1;
    const size_t length = strlen(password);
    if (length > (size_t)size) return -1;
    memcpy(out, password, length);
    return (int)length;
}

/* How many certificates of a text were added; the end of the text isn't an error. */
static int add_certificates(X509_STORE *store, SSL_CTX *asks, BIO *from) {
    int count = 0;
    for (X509 *one; (one = PEM_read_bio_X509_AUX(from, NULL, given_password, NULL)); count++) {
        const int is_in = X509_STORE_add_cert(store, one) && (!asks || SSL_CTX_add_client_CA(asks, one));
        X509_free(one);
        if (!is_in) return -1;
    }
    const uint32_t last = ERR_peek_last_error();
    if (ERR_GET_LIB(last) == ERR_LIB_PEM && ERR_GET_REASON(last) == PEM_R_NO_START_LINE) { ERR_clear_error(); return count; }
    return last ? -1 : count;
}

static int use_chain(SSL_CTX *ctx, X509 *first, STACK_OF(X509) *rest) {
    if (!SSL_CTX_use_certificate(ctx, first) || !SSL_CTX_clear_chain_certs(ctx)) return 0;
    for (size_t i = 0; rest && i < sk_X509_num(rest); i++)
        if (!SSL_CTX_add1_chain_cert(ctx, sk_X509_value(rest, i))) return 0;
    return 1;
}

static int set_certificate(SSL_CTX *ctx, BIO *from) {
    X509 *first = PEM_read_bio_X509_AUX(from, NULL, given_password, NULL);
    if (!first) return 0;
    STACK_OF(X509) *rest = sk_X509_new_null();
    int is_set = rest != NULL;
    for (X509 *one; is_set && (one = PEM_read_bio_X509(from, NULL, given_password, NULL));)
        if (!sk_X509_push(rest, one)) { X509_free(one); is_set = 0; }
    const uint32_t last = ERR_peek_last_error();
    if (is_set && last) {
        if (ERR_GET_LIB(last) == ERR_LIB_PEM && ERR_GET_REASON(last) == PEM_R_NO_START_LINE) ERR_clear_error();
        else is_set = 0;
    }
    is_set = is_set && use_chain(ctx, first, rest);
    X509_free(first);
    sk_X509_pop_free(rest, X509_free);
    return is_set;
}

static int set_bundle(struct Context *c, const uint8_t *bytes, size_t size, const char *password) {
    BIO *from = BIO_new_mem_buf(bytes, (ossl_ssize_t)size);
    PKCS12 *bundle = from ? d2i_PKCS12_bio(from, NULL) : NULL;
    EVP_PKEY *key = NULL;
    X509 *first = NULL;
    STACK_OF(X509) *rest = NULL;
    int is_set = bundle && PKCS12_parse(bundle, password, &key, &first, &rest) && first && key && use_chain(c->ctx, first, rest) && SSL_CTX_use_PrivateKey(c->ctx, key);
    for (size_t i = 0; is_set && rest && i < sk_X509_num(rest); i++) {
        X509_STORE *store = own_store(c);
        is_set = store && X509_STORE_add_cert(store, sk_X509_value(rest, i)) && SSL_CTX_add_client_CA(c->ctx, sk_X509_value(rest, i));
    }
    EVP_PKEY_free(key);
    X509_free(first);
    sk_X509_pop_free(rest, X509_free);
    PKCS12_free(bundle);
    BIO_free(from);
    return is_set;
}

/* ("tls", "context", lowest version, highest version) */
static JSValue new_context(JSContext *ctx, int argc, JSValueConst *argv) {
    int32_t lowest = 0, highest = 0;
    if (argc < 4 || JS_ToInt32(ctx, &lowest, argv[2]) || JS_ToInt32(ctx, &highest, argv[3])) return JS_EXCEPTION;
    struct Context *c = calloc(1, sizeof *c);
    if (!c || !(c->ctx = SSL_CTX_new(TLS_method()))) { free(c); return JS_ThrowOutOfMemory(ctx); }
    SSL_CTX_set_session_cache_mode(c->ctx, SSL_SESS_CACHE_CLIENT | SSL_SESS_CACHE_SERVER | SSL_SESS_CACHE_NO_INTERNAL | SSL_SESS_CACHE_NO_AUTO_CLEAR);
    SSL_CTX_sess_set_new_cb(c->ctx, new_session);
    SSL_CTX_set_keylog_callback(c->ctx, key_line);
    SSL_CTX_set_select_certificate_cb(c->ctx, hello);
    SSL_CTX_set_cert_cb(c->ctx, choose_certificate, NULL);
    SSL_CTX_set_alpn_select_cb(c->ctx, choose_protocol, NULL);
    if (!SSL_CTX_set_min_proto_version(c->ctx, (uint16_t)lowest) || !SSL_CTX_set_max_proto_version(c->ctx, (uint16_t)highest)) {
        SSL_CTX_free(c->ctx);
        free(c);
        return wrong(ctx, "VERSION");
    }
    JSValue made = JS_NewObjectClass(ctx, (int)context_class);
    if (JS_IsException(made)) { SSL_CTX_free(c->ctx); free(c); return made; }
    JS_SetOpaque(made, c);
    return made;
}

/* ("tls", "roots"): whom Node trusts, in its own file */
static const char *const node_roots[] = {
#define NODE_WANT_INTERNALS 1
#include "../node/node_root_certs.h"
};

static JSValue root_certificates(JSContext *ctx) {
    JSValue out = JS_NewArray(ctx);
    for (uint32_t i = 0; i < sizeof node_roots / sizeof *node_roots; i++) JS_SetPropertyUint32(ctx, out, i, JS_NewString(ctx, node_roots[i]));
    return out;
}

/* ("tls", "store", bytes of PEM) */
static JSValue new_store(JSContext *ctx, JSValueConst given) {
    size_t size = 0;
    uint8_t *bytes = JS_GetUint8Array(ctx, &size, given);
    if (!bytes) return JS_EXCEPTION;
    X509_STORE *store = X509_STORE_new();
    BIO *from = BIO_new_mem_buf(bytes, (ossl_ssize_t)size);
    const int count = store && from ? add_certificates(store, NULL, from) : -1;
    BIO_free(from);
    if (count < 0) { X509_STORE_free(store); return wrong(ctx, "STORE"); }
    JSValue made = JS_NewObjectClass(ctx, (int)store_class);
    if (JS_IsException(made)) { X509_STORE_free(store); return made; }
    JS_SetOpaque(made, store);
    return made;
}

/* ("tls", "set", context, what, value, password) */
static JSValue set_context(JSContext *ctx, int argc, JSValueConst *argv) {
    struct Context *c = argc > 5 ? JS_GetOpaque2(ctx, argv[2], context_class) : NULL;
    if (!c) return argc > 5 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "tls: nothing given");
    const char *what = JS_ToCString(ctx, argv[3]);
    if (!what) return JS_EXCEPTION;
    char word[16];
    strncpy(word, what, sizeof word - 1);
    word[sizeof word - 1] = 0;
    JS_FreeCString(ctx, what);
    ERR_clear_error();
    if (!strcmp(word, "roots")) {
        X509_STORE *store = JS_GetOpaque2(ctx, argv[4], store_class);
        if (!store) return JS_EXCEPTION;
        X509_STORE_up_ref(store);
        SSL_CTX_set_cert_store(c->ctx, store);
        c->is_shared = 1;
        return JS_UNDEFINED;
    }
    if (JS_IsNumber(argv[4])) {
        int64_t number = 0;
        if (JS_ToInt64(ctx, &number, argv[4])) return JS_EXCEPTION;
        if (!strcmp(word, "lowest")) return SSL_CTX_set_min_proto_version(c->ctx, (uint16_t)number) ? JS_UNDEFINED : wrong(ctx, "VERSION");
        if (!strcmp(word, "options")) SSL_CTX_set_options(c->ctx, (uint32_t)number);
        else if (!strcmp(word, "partial")) X509_STORE_set_flags(own_store(c), X509_V_FLAG_PARTIAL_CHAIN);
        else if (!strcmp(word, "timeout")) SSL_CTX_set_timeout(c->ctx, (uint32_t)number);
        else return JS_ThrowTypeError(ctx, "tls: unknown");
        return JS_UNDEFINED;
    }
    if (JS_IsString(argv[4])) {
        const char *text = JS_ToCString(ctx, argv[4]);
        if (!text) return JS_EXCEPTION;
        int is_set = -1;
        if (!strcmp(word, "ciphers")) is_set = SSL_CTX_set_cipher_list(c->ctx, text);
        else if (!strcmp(word, "suites")) is_set = SSL_CTX_set_ciphersuites(c->ctx, text);
        else if (!strcmp(word, "curves")) is_set = SSL_CTX_set1_groups_list(c->ctx, text);
        else if (!strcmp(word, "sigalgs")) is_set = SSL_CTX_set1_sigalgs_list(c->ctx, text);
        JS_FreeCString(ctx, text);
        return is_set < 0 ? JS_ThrowTypeError(ctx, "tls: unknown") : is_set ? JS_UNDEFINED : wrong(ctx, "FAILED");
    }
    size_t size = 0;
    const char *password = JS_IsString(argv[5]) ? JS_ToCString(ctx, argv[5]) : NULL;
    /* Asked for last: nothing runs a script from here on. */
    uint8_t *bytes = JS_GetUint8Array(ctx, &size, argv[4]);
    if (!bytes) { if (password) JS_FreeCString(ctx, password); return JS_EXCEPTION; }
    int is_set = -1;
    BIO *from = BIO_new_mem_buf(bytes, (ossl_ssize_t)size);
    if (!from) is_set = 0;
    else if (!strcmp(word, "ca")) {
        X509_STORE *store = own_store(c);
        is_set = store && add_certificates(store, c->ctx, from) >= 0;
    } else if (!strcmp(word, "crl")) {
        X509_STORE *store = own_store(c);
        X509_CRL *list = PEM_read_bio_X509_CRL(from, NULL, given_password, NULL);
        is_set = store && list && X509_STORE_add_crl(store, list) && X509_STORE_set_flags(store, X509_V_FLAG_CRL_CHECK | X509_V_FLAG_CRL_CHECK_ALL);
        X509_CRL_free(list);
    } else if (!strcmp(word, "cert")) is_set = set_certificate(c->ctx, from);
    else if (!strcmp(word, "key")) {
        EVP_PKEY *key = PEM_read_bio_PrivateKey(from, NULL, given_password, (void *)password);
        is_set = key && SSL_CTX_use_PrivateKey(c->ctx, key);
        EVP_PKEY_free(key);
    } else if (!strcmp(word, "pfx")) is_set = set_bundle(c, bytes, size, password);
    else if (!strcmp(word, "id")) is_set = SSL_CTX_set_session_id_context(c->ctx, bytes, size);
    else if (!strcmp(word, "tickets")) is_set = size == 48 && SSL_CTX_set_tlsext_ticket_keys(c->ctx, bytes, size);
    BIO_free(from);
    if (password) JS_FreeCString(ctx, password);
    return is_set < 0 ? JS_ThrowTypeError(ctx, "tls: unknown") : is_set ? JS_UNDEFINED : wrong(ctx, "FAILED");
}

/* --- Certificates, as the object that `getPeerCertificate` gives */
static JSValue name_object(JSContext *ctx, X509_NAME *name) {
    const int count = X509_NAME_entry_count(name);
    if (count == 0) return JS_UNDEFINED;
    JSValue out = JS_NewObjectProto(ctx, JS_NULL);
    for (int i = 0; i < count; i++) {
        X509_NAME_ENTRY *entry = X509_NAME_get_entry(name, i);
        ASN1_OBJECT *kind = X509_NAME_ENTRY_get_object(entry);
        const int nid = OBJ_obj2nid(kind);
        char key[80];
        if (nid != NID_undef) snprintf(key, sizeof key, "%s", OBJ_nid2sn(nid));
        else OBJ_obj2txt(key, sizeof key, kind, 1);
        uint8_t *text = NULL;
        const int size = ASN1_STRING_to_UTF8(&text, X509_NAME_ENTRY_get_data(entry));
        if (size < 0) { ERR_clear_error(); continue; }
        JSValue value = JS_NewStringLen(ctx, (const char *)text, (size_t)size), had = JS_GetPropertyStr(ctx, out, key);
        OPENSSL_free(text);
        if (JS_IsUndefined(had)) JS_SetPropertyStr(ctx, out, key, value);
        else if (JS_IsArray(had)) {
            int64_t length = 0;
            JS_GetLength(ctx, had, &length);
            JS_SetPropertyUint32(ctx, had, (uint32_t)length, value);
            JS_FreeValue(ctx, had);
        } else {
            JSValue both = JS_NewArray(ctx);
            JS_SetPropertyUint32(ctx, both, 0, had);
            JS_SetPropertyUint32(ctx, both, 1, value);
            JS_SetPropertyStr(ctx, out, key, both);
        }
    }
    return out;
}

/* A name with a comma or a quote in it could pass for two, so it's put in quotes, as JSON. */
static void put_name(BIO *out, const uint8_t *name, size_t size, int is_utf8) {
    int is_safe = 1;
    for (size_t i = 0; i < size && is_safe; i++) {
        const uint8_t c = name[i];
        is_safe = !(c == '"' || c == '\\' || c == ',' || c == '\'' || c < ' ' || c == 0x7f || (!is_utf8 && c > '~'));
    }
    if (is_safe) { BIO_write_all(out, name, size); return; }
    BIO_puts(out, "\"");
    for (size_t i = 0; i < size; i++) {
        const uint8_t c = name[i];
        if (c == '\\') BIO_puts(out, "\\\\");
        else if (c == '"') BIO_puts(out, "\\\"");
        else if ((c >= ' ' && c != ',' && c <= '~') || (is_utf8 && c & 0x80)) BIO_write_all(out, &c, 1);
        else BIO_printf(out, "\\u00%02x", c);
    }
    BIO_puts(out, "\"");
}

static void put_general_name(BIO *out, const GENERAL_NAME *name) {
    const ASN1_STRING *text = name->type == GEN_DNS || name->type == GEN_EMAIL || name->type == GEN_URI ? name->d.ia5 : NULL;
    if (text) {
        BIO_puts(out, name->type == GEN_DNS ? "DNS:" : name->type == GEN_EMAIL ? "email:" : "URI:");
        put_name(out, ASN1_STRING_get0_data(text), (size_t)ASN1_STRING_length(text), 0);
    } else if (name->type == GEN_IPADD) {
        const uint8_t *b = ASN1_STRING_get0_data(name->d.ip);
        const int size = ASN1_STRING_length(name->d.ip);
        BIO_puts(out, "IP Address:");
        if (size == 4) BIO_printf(out, "%d.%d.%d.%d", b[0], b[1], b[2], b[3]);
        else if (size == 16) for (int i = 0; i < 8; i++) BIO_printf(out, i ? ":%X" : "%X", b[2 * i] << 8 | b[2 * i + 1]);
        else BIO_printf(out, "<invalid length=%d>", size);
    } else if (name->type == GEN_DIRNAME) {
        BIO *whole = BIO_new(BIO_s_mem());
        const uint8_t *bytes = NULL;
        size_t size = 0;
        BIO_puts(out, "DirName:");
        if (whole) {
            X509_NAME_print_ex(whole, name->d.dirn, 0, (XN_FLAG_RFC2253 & ~XN_FLAG_SEP_MASK & ~ASN1_STRFLGS_ESC_MSB) | XN_FLAG_SEP_COMMA_PLUS);
            BIO_mem_contents(whole, &bytes, &size);
            put_name(out, bytes, size, 1);
            BIO_free(whole);
        }
    } else if (name->type == GEN_RID) {
        char oid[256];
        OBJ_obj2txt(oid, sizeof oid, name->d.rid, 1);
        BIO_printf(out, "Registered ID:%s", oid);
    } else if (name->type == GEN_OTHERNAME) BIO_puts(out, "othername:<unsupported>");
    else if (name->type == GEN_X400) BIO_puts(out, "X400Name:<unsupported>");
    else BIO_puts(out, "EdiPartyName:<unsupported>");
}

static void put(JSContext *ctx, JSValue out, const char *name, JSValue value) { JS_SetPropertyStr(ctx, out, name, value); }

static JSValue print_of(JSContext *ctx, X509 *x, const EVP_MD *kind) {
    uint8_t bytes[EVP_MAX_MD_SIZE];
    unsigned size = 0;
    char text[EVP_MAX_MD_SIZE * 3 + 1];
    if (!X509_digest(x, kind, bytes, &size)) return JS_UNDEFINED;
    for (unsigned i = 0; i < size; i++) snprintf(text + 3 * i, 4, i + 1 < size ? "%02X:" : "%02X", bytes[i]);
    return JS_NewString(ctx, text);
}

static JSValue number_text(JSContext *ctx, const BIGNUM *number) {
    BIO *out = BIO_new(BIO_s_mem());
    if (!out) return JS_ThrowOutOfMemory(ctx);
    BN_print(out, number);
    JSValue lower = text_of(ctx, out);
    const char *text = JS_ToCString(ctx, lower);
    JSValue made = JS_UNDEFINED;
    if (text) {
        /* Whole bytes, in capitals. */
        const size_t size = strlen(text), odd = size % 2;
        char *all = malloc(size + 2);
        if (all) {
            all[0] = '0';
            for (size_t i = 0; i <= size; i++) all[i + odd] = text[i] >= 'a' && text[i] <= 'f' ? (char)(text[i] - 32) : text[i];
            made = JS_NewString(ctx, all);
            free(all);
        }
        JS_FreeCString(ctx, text);
    }
    JS_FreeValue(ctx, lower);
    return made;
}

static JSValue certificate(JSContext *ctx, X509 *x) {
    JSValue out = JS_NewObject(ctx);
    put(ctx, out, "subject", name_object(ctx, X509_get_subject_name(x)));
    put(ctx, out, "issuer", name_object(ctx, X509_get_issuer_name(x)));
    GENERAL_NAMES *names = X509_get_ext_d2i(x, NID_subject_alt_name, NULL, NULL);
    if (names) {
        BIO *text = BIO_new(BIO_s_mem());
        for (size_t i = 0; text && i < sk_GENERAL_NAME_num(names); i++) {
            if (i) BIO_puts(text, ", ");
            put_general_name(text, sk_GENERAL_NAME_value(names, i));
        }
        if (text) put(ctx, out, "subjectaltname", text_of(ctx, text));
        GENERAL_NAMES_free(names);
    }
    AUTHORITY_INFO_ACCESS *places = X509_get_ext_d2i(x, NID_info_access, NULL, NULL);
    if (places) {
        BIO *text = BIO_new(BIO_s_mem());
        for (size_t i = 0; text && i < sk_ACCESS_DESCRIPTION_num(places); i++) {
            const ACCESS_DESCRIPTION *one = sk_ACCESS_DESCRIPTION_value(places, i);
            char kind[80];
            OBJ_obj2txt(kind, sizeof kind, one->method, 0);
            BIO_printf(text, i ? "\n%s - " : "%s - ", kind);
            put_general_name(text, one->location);
        }
        if (text) put(ctx, out, "infoAccess", text_of(ctx, text));
        AUTHORITY_INFO_ACCESS_free(places);
    }
    put(ctx, out, "ca", JS_NewBool(ctx, X509_check_ca(x) == 1));
    EVP_PKEY *key = X509_get_pubkey(x);
    const RSA *rsa = key && EVP_PKEY_id(key) == EVP_PKEY_RSA ? EVP_PKEY_get0_RSA(key) : NULL;
    const EC_KEY *ec = key && EVP_PKEY_id(key) == EVP_PKEY_EC ? EVP_PKEY_get0_EC_KEY(key) : NULL;
    if (rsa) {
        char exponent[24];
        uint8_t *bytes = NULL;
        uint64_t e = 0;
        BN_get_u64(RSA_get0_e(rsa), &e);
        snprintf(exponent, sizeof exponent, "0x%llx", (unsigned long long)e);
        put(ctx, out, "modulus", number_text(ctx, RSA_get0_n(rsa)));
        put(ctx, out, "bits", JS_NewInt32(ctx, (int)BN_num_bits(RSA_get0_n(rsa))));
        put(ctx, out, "exponent", JS_NewString(ctx, exponent));
        const int size = i2d_RSA_PUBKEY(rsa, &bytes);
        if (size > 0) put(ctx, out, "pubkey", bytes_of(ctx, bytes, (size_t)size));
        OPENSSL_free(bytes);
    } else if (ec) {
        const EC_GROUP *group = EC_KEY_get0_group(ec);
        uint8_t *bytes = NULL;
        put(ctx, out, "bits", JS_NewInt32(ctx, (int)EC_GROUP_order_bits(group)));
        const size_t size = EC_KEY_key2buf(ec, EC_KEY_get_conv_form(ec), &bytes, NULL);
        if (size > 0) put(ctx, out, "pubkey", bytes_of(ctx, bytes, size));
        OPENSSL_free(bytes);
        const int nid = EC_GROUP_get_curve_name(group);
        if (nid != NID_undef) {
            put(ctx, out, "asn1Curve", JS_NewString(ctx, OBJ_nid2sn(nid)));
            const char *nist = EC_curve_nid2nist(nid);
            if (nist) put(ctx, out, "nistCurve", JS_NewString(ctx, nist));
        }
    }
    EVP_PKEY_free(key);
    for (int i = 0; i < 2; i++) {
        BIO *text = BIO_new(BIO_s_mem());
        if (!text) break;
        ASN1_TIME_print(text, i ? X509_get0_notAfter(x) : X509_get0_notBefore(x));
        put(ctx, out, i ? "valid_to" : "valid_from", text_of(ctx, text));
    }
    put(ctx, out, "fingerprint", print_of(ctx, x, EVP_sha1()));
    put(ctx, out, "fingerprint256", print_of(ctx, x, EVP_sha256()));
    put(ctx, out, "fingerprint512", print_of(ctx, x, EVP_sha512()));
    EXTENDED_KEY_USAGE *uses = X509_get_ext_d2i(x, NID_ext_key_usage, NULL, NULL);
    if (uses) {
        JSValue all = JS_NewArray(ctx);
        for (size_t i = 0; i < sk_ASN1_OBJECT_num(uses); i++) {
            char oid[256];
            OBJ_obj2txt(oid, sizeof oid, sk_ASN1_OBJECT_value(uses, i), 1);
            JS_SetPropertyUint32(ctx, all, (uint32_t)i, JS_NewString(ctx, oid));
        }
        put(ctx, out, "ext_key_usage", all);
        EXTENDED_KEY_USAGE_free(uses);
    }
    BIGNUM *serial = ASN1_INTEGER_to_BN(X509_get0_serialNumber(x), NULL);
    if (serial) put(ctx, out, "serialNumber", number_text(ctx, serial));
    BN_free(serial);
    uint8_t *raw = NULL;
    const int size = i2d_X509(x, &raw);
    if (size > 0) put(ctx, out, "raw", bytes_of(ctx, raw, (size_t)size));
    OPENSSL_free(raw);
    ERR_clear_error();
    return out;
}

/* The other side's certificate and, when `is_whole`, those who signed it, each in `issuerCertificate`. The last one that
 * signed itself is its own. */
static JSValue peer_certificate(JSContext *ctx, struct Tls *t, int is_whole) {
    STACK_OF(X509) *chain = SSL_get_peer_full_cert_chain(t->ssl);
    if (!chain || !sk_X509_num(chain)) return JS_UNDEFINED;
    X509 *one = sk_X509_value(chain, 0);
    JSValue first = certificate(ctx, one);
    if (!is_whole) return first;
    JSValue at = JS_DupValue(ctx, first);
    X509_up_ref(one);
    for (int depth = 0; depth < 32 && X509_check_issued(one, one) != X509_V_OK; depth++) {
        X509 *next = NULL;
        for (size_t i = 1; i < sk_X509_num(chain) && !next; i++)
            if (X509_check_issued(sk_X509_value(chain, i), one) == X509_V_OK) { next = sk_X509_value(chain, i); X509_up_ref(next); }
        if (!next) {
            X509_STORE_CTX *look = X509_STORE_CTX_new();
            if (!look || !X509_STORE_CTX_init(look, SSL_CTX_get_cert_store(SSL_get_SSL_CTX(t->ssl)), NULL, NULL) || X509_STORE_CTX_get1_issuer(&next, look, one) != 1) next = NULL;
            X509_STORE_CTX_free(look);
        }
        if (!next || next == one) { X509_free(next); X509_free(one); ERR_clear_error(); JS_FreeValue(ctx, at); return first; }
        JSValue above = certificate(ctx, next);
        JS_SetPropertyStr(ctx, at, "issuerCertificate", JS_DupValue(ctx, above));
        JS_FreeValue(ctx, at);
        at = above;
        X509_free(one);
        one = next;
    }
    if (X509_check_issued(one, one) == X509_V_OK) JS_SetPropertyStr(ctx, at, "issuerCertificate", JS_DupValue(ctx, at));
    X509_free(one);
    ERR_clear_error();
    JS_FreeValue(ctx, at);
    return first;
}

#define NAMED(name) case X509_V_ERR_##name: return #name;
static const char *verdict_name(long verdict) {
    switch (verdict) {
    NAMED(UNABLE_TO_GET_ISSUER_CERT) NAMED(UNABLE_TO_GET_CRL) NAMED(UNABLE_TO_DECRYPT_CERT_SIGNATURE) NAMED(UNABLE_TO_DECRYPT_CRL_SIGNATURE)
    NAMED(UNABLE_TO_DECODE_ISSUER_PUBLIC_KEY) NAMED(CERT_SIGNATURE_FAILURE) NAMED(CRL_SIGNATURE_FAILURE) NAMED(CERT_NOT_YET_VALID) NAMED(CERT_HAS_EXPIRED)
    NAMED(CRL_NOT_YET_VALID) NAMED(CRL_HAS_EXPIRED) NAMED(ERROR_IN_CERT_NOT_BEFORE_FIELD) NAMED(ERROR_IN_CERT_NOT_AFTER_FIELD)
    NAMED(ERROR_IN_CRL_LAST_UPDATE_FIELD) NAMED(ERROR_IN_CRL_NEXT_UPDATE_FIELD) NAMED(OUT_OF_MEM) NAMED(DEPTH_ZERO_SELF_SIGNED_CERT)
    NAMED(SELF_SIGNED_CERT_IN_CHAIN) NAMED(UNABLE_TO_GET_ISSUER_CERT_LOCALLY) NAMED(UNABLE_TO_VERIFY_LEAF_SIGNATURE) NAMED(CERT_CHAIN_TOO_LONG)
    NAMED(CERT_REVOKED) NAMED(INVALID_CA) NAMED(PATH_LENGTH_EXCEEDED) NAMED(INVALID_PURPOSE) NAMED(CERT_UNTRUSTED) NAMED(CERT_REJECTED) NAMED(HOSTNAME_MISMATCH)
    default: return "UNSPECIFIED";
    }
}

/* --- Connections */
/* ("tls", "wrap", context, is a server) */
static JSValue new_tls(JSContext *ctx, int argc, JSValueConst *argv) {
    struct Context *c = argc > 3 ? JS_GetOpaque2(ctx, argv[2], context_class) : NULL;
    if (!c) return argc > 3 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "tls: nothing given");
    struct Tls *t = calloc(1, sizeof *t);
    if (!t) return JS_ThrowOutOfMemory(ctx);
    t->is_server = JS_ToBool(ctx, argv[3]);
    t->chosen_at = -1;
    t->ssl = SSL_new(c->ctx);
    t->in = BIO_new(BIO_s_mem());
    t->out = BIO_new(BIO_s_mem());
    if (!t->ssl || !t->in || !t->out) { BIO_free(t->in); BIO_free(t->out); tls_done(t); free(t); return JS_ThrowOutOfMemory(ctx); }
    BIO_set_mem_eof_return(t->in, -1);
    BIO_set_mem_eof_return(t->out, -1);
    SSL_set_bio(t->ssl, t->in, t->out);
    SSL_set_app_data(t->ssl, t);
    SSL_set_mode(t->ssl, SSL_MODE_ENABLE_PARTIAL_WRITE | SSL_MODE_ACCEPT_MOVING_WRITE_BUFFER);
    SSL_set_verify(t->ssl, t->is_server ? SSL_VERIFY_NONE : SSL_VERIFY_PEER, looked_at);
    if (t->is_server) SSL_set_accept_state(t->ssl); else SSL_set_connect_state(t->ssl);
    JSValue made = JS_NewObjectClass(ctx, (int)tls_class);
    if (JS_IsException(made)) { tls_done(t); free(t); return made; }
    JS_SetOpaque(made, t);
    return made;
}

/* One more go at the handshake: "done", "more", or "choose" when JavaScript has to choose a certificate. */
static JSValue step(JSContext *ctx, struct Tls *t) {
    ERR_clear_error();
    const int got = SSL_do_handshake(t->ssl);
    if (got == 1) return JS_NewString(ctx, "done");
    const int why = SSL_get_error(t->ssl, got);
    if (t->waits) { t->waits = 0; ERR_clear_error(); return JS_NewString(ctx, "choose"); }
    if (why == SSL_ERROR_WANT_READ || why == SSL_ERROR_WANT_WRITE) return JS_NewString(ctx, "more");
    return wrong(ctx, "HANDSHAKE_FAILURE");
}

static JSValue read_some(JSContext *ctx, struct Tls *t) {
    ERR_clear_error();
    uint8_t *bytes = malloc(65536);
    if (!bytes) return JS_ThrowOutOfMemory(ctx);
    size_t size = 0;
    int got = 1;
    while (size + 16384 <= 65536 && (got = SSL_read(t->ssl, bytes + size, 16384)) > 0) size += (size_t)got;
    if (size > 0) { JSValue out = bytes_of(ctx, bytes, size); free(bytes); ERR_clear_error(); return out; }
    free(bytes);
    const int why = SSL_get_error(t->ssl, got);
    if (why == SSL_ERROR_ZERO_RETURN) return JS_NULL;
    if (why == SSL_ERROR_WANT_READ || why == SSL_ERROR_WANT_WRITE) return JS_UNDEFINED;
    return wrong(ctx, "READ");
}

static JSValue session_bytes(JSContext *ctx, SSL_SESSION *session) {
    uint8_t *bytes = NULL;
    const int size = session ? i2d_SSL_SESSION(session, &bytes) : 0;
    JSValue out = size > 0 ? bytes_of(ctx, bytes, (size_t)size) : JS_UNDEFINED;
    OPENSSL_free(bytes);
    return out;
}

static int keep_bytes(uint8_t **at, size_t *size, const uint8_t *bytes, size_t count) {
    uint8_t *mine = malloc(count ? count : 1);
    if (!mine) return 0;
    memcpy(mine, bytes, count);
    free(*at);
    *at = mine;
    *size = count;
    return 1;
}

/* ("tls", "ask", tls, what, and what belongs to it) */
static JSValue ask(JSContext *ctx, struct Tls *t, const char *what, int argc, JSValueConst *argv) {
    SSL *ssl = t->ssl;
#define IS(name) (!strcmp(what, name))
    if (IS("step")) return step(ctx, t);
    if (IS("read")) return read_some(ctx, t);
    if (IS("take")) {
        const uint8_t *bytes = NULL;
        size_t size = 0;
        BIO_mem_contents(t->out, &bytes, &size);
        if (!size) return JS_UNDEFINED;
        JSValue out = bytes_of(ctx, bytes, size);
        BIO_reset(t->out);
        return out;
    }
    if (IS("end")) { ERR_clear_error(); SSL_shutdown(ssl); ERR_clear_error(); return JS_UNDEFINED; }
    if (IS("close")) { tls_done(t); return JS_UNDEFINED; }
    if (IS("news")) {
        /* [lines of keys, sessions...] */
        if (!t->keys && !t->session_count) return JS_UNDEFINED;
        JSValue out = JS_NewArray(ctx);
        JS_SetPropertyUint32(ctx, out, 0, t->keys ? JS_NewString(ctx, t->keys) : JS_UNDEFINED);
        for (int i = 0; i < t->session_count; i++) {
            JS_SetPropertyUint32(ctx, out, (uint32_t)i + 1, bytes_of(ctx, t->sessions[i], t->session_sizes[i]));
            free(t->sessions[i]);
        }
        t->session_count = 0;
        free(t->keys);
        t->keys = NULL;
        return out;
    }
    if (IS("offered")) {
        JSValue out = JS_NewObject(ctx);
        const char *name = SSL_get_servername(ssl, TLSEXT_NAMETYPE_host_name);
        put(ctx, out, "servername", name ? JS_NewString(ctx, name) : JS_UNDEFINED);
        put(ctx, out, "protocols", t->offered ? bytes_of(ctx, t->offered, t->offered_size) : JS_UNDEFINED);
        put(ctx, out, "tlsTicket", JS_NewBool(ctx, t->is_resumable));
        put(ctx, out, "OCSPRequest", JS_NewBool(ctx, t->wants_status));
        return out;
    }
    if (IS("verdict")) {
        X509 *theirs = SSL_get_peer_certificate(ssl);
        long verdict = SSL_get_verify_result(ssl);
        if (verdict == X509_V_OK && t->bad) verdict = t->bad;
        /* A client always needs one to look at. */
        if (!theirs && !t->is_server) verdict = X509_V_ERR_UNSPECIFIED;
        X509_free(theirs);
        if (verdict == X509_V_OK) return JS_UNDEFINED;
        JSValue out = JS_NewArray(ctx);
        JS_SetPropertyUint32(ctx, out, 0, JS_NewString(ctx, X509_verify_cert_error_string(verdict)));
        JS_SetPropertyUint32(ctx, out, 1, JS_NewString(ctx, verdict_name(verdict)));
        return out;
    }
    if (IS("has peer")) { X509 *theirs = SSL_get_peer_certificate(ssl); X509_free(theirs); return JS_NewBool(ctx, theirs != NULL); }
    if (IS("peer")) return peer_certificate(ctx, t, argc > 4 && JS_ToBool(ctx, argv[4]));
    if (IS("mine")) { X509 *own = SSL_get_certificate(ssl); return own ? certificate(ctx, own) : JS_UNDEFINED; }
    if (IS("cipher")) {
        const SSL_CIPHER *cipher = SSL_get_current_cipher(ssl);
        if (!cipher) return JS_UNDEFINED;
        JSValue out = JS_NewObject(ctx);
        put(ctx, out, "name", JS_NewString(ctx, SSL_CIPHER_get_name(cipher)));
        put(ctx, out, "standardName", JS_NewString(ctx, SSL_CIPHER_standard_name(cipher)));
        put(ctx, out, "version", JS_NewString(ctx, SSL_CIPHER_get_min_version(cipher) == TLS1_3_VERSION ? "TLSv1.3" : SSL_CIPHER_get_min_version(cipher) == TLS1_2_VERSION ? "TLSv1.2" : "TLSv1.0"));
        return out;
    }
    if (IS("protocol")) return JS_NewString(ctx, SSL_get_version(ssl));
    if (IS("group")) { const char *name = SSL_get_group_name(SSL_get_group_id(ssl)); return name ? JS_NewString(ctx, name) : JS_UNDEFINED; }
    if (IS("alpn")) {
        const uint8_t *name = NULL;
        unsigned size = 0;
        SSL_get0_alpn_selected(ssl, &name, &size);
        return size ? JS_NewStringLen(ctx, (const char *)name, size) : JS_FALSE;
    }
    if (IS("server name")) { const char *name = SSL_get_servername(ssl, TLSEXT_NAMETYPE_host_name); return name ? JS_NewString(ctx, name) : JS_FALSE; }
    if (IS("reused")) return JS_NewBool(ctx, SSL_session_reused(ssl));
    if (IS("session")) return session_bytes(ctx, SSL_get_session(ssl));
    if (IS("ticket")) {
        const uint8_t *bytes = NULL;
        size_t size = 0;
        SSL_SESSION *session = SSL_get_session(ssl);
        if (session) SSL_SESSION_get0_ticket(session, &bytes, &size);
        return size ? bytes_of(ctx, bytes, size) : JS_UNDEFINED;
    }
    if (IS("finished") || IS("peer finished")) {
        uint8_t bytes[EVP_MAX_MD_SIZE];
        const size_t size = IS("finished") ? SSL_get_finished(ssl, bytes, sizeof bytes) : SSL_get_peer_finished(ssl, bytes, sizeof bytes);
        return size && size <= sizeof bytes ? bytes_of(ctx, bytes, size) : JS_UNDEFINED;
    }
    if (IS("status")) {
        const uint8_t *bytes = NULL;
        size_t size = 0;
        SSL_get0_ocsp_response(ssl, &bytes, &size);
        return size ? bytes_of(ctx, bytes, size) : JS_NULL;
    }
    if (IS("want status")) { SSL_enable_ocsp_stapling(ssl); return JS_UNDEFINED; }
    if (IS("want sessions")) { t->wants_sessions = 1; return JS_UNDEFINED; }
    if (IS("want keys")) { t->wants_keys = 1; return JS_UNDEFINED; }
    if (IS("chosen")) { t->has_chosen = 1; return JS_UNDEFINED; }
    if (argc < 5) return JS_ThrowTypeError(ctx, "tls: nothing given");
    if (IS("context")) {
        struct Context *c = JS_GetOpaque2(ctx, argv[4], context_class);
        if (!c) return JS_EXCEPTION;
        return SSL_set_SSL_CTX(ssl, c->ctx) ? JS_UNDEFINED : wrong(ctx, "CONTEXT");
    }
    if (IS("server name is")) {
        const char *name = JS_ToCString(ctx, argv[4]);
        if (!name) return JS_EXCEPTION;
        const int is_set = SSL_set_tlsext_host_name(ssl, name);
        JS_FreeCString(ctx, name);
        ERR_clear_error();
        return JS_NewBool(ctx, is_set);
    }
    if (IS("verify") || IS("protocol at") || IS("fragment")) {
        int32_t number = 0;
        if (JS_ToInt32(ctx, &number, argv[4])) return JS_EXCEPTION;
        if (IS("verify")) SSL_set_verify(ssl, number, looked_at);
        else if (IS("protocol at")) t->chosen_at = number;
        else return JS_NewInt32(ctx, SSL_set_max_send_fragment(ssl, (size_t)(number < 0 ? 0 : number)));
        return JS_UNDEFINED;
    }
    if (IS("export")) {
        int32_t count = 0;
        size_t label_size = 0, size = 0;
        if (argc < 7 || JS_ToInt32(ctx, &count, argv[4]) || count < 0 || count > 1 << 20) return JS_ThrowRangeError(ctx, "tls: too long");
        const char *label = JS_ToCStringLen(ctx, &label_size, argv[5]);
        if (!label) return JS_EXCEPTION;
        uint8_t *with = JS_IsUndefined(argv[6]) ? NULL : JS_GetUint8Array(ctx, &size, argv[6]), *out = malloc((size_t)count + 1);
        const int is_made = out && SSL_export_keying_material(ssl, out, (size_t)count, label, label_size, with, size, with != NULL);
        JS_FreeCString(ctx, label);
        JSValue made = is_made ? bytes_of(ctx, out, (size_t)count) : wrong(ctx, "EXPORT");
        free(out);
        return made;
    }
    int64_t from = 0;
    if (IS("write") && (argc < 6 || JS_ToInt64(ctx, &from, argv[5]))) return JS_EXCEPTION;
    size_t size = 0;
    uint8_t *bytes = JS_GetUint8Array(ctx, &size, argv[4]);
    if (!bytes) return JS_EXCEPTION;
    ERR_clear_error();
    if (IS("write")) {
        if (from < 0 || (uint64_t)from > size) return JS_ThrowRangeError(ctx, "tls: outside its bytes");
        size -= (size_t)from;
        if (!size) return JS_NewInt32(ctx, 0);
        const int went = SSL_write(ssl, bytes + from, size > 65536 ? 65536 : (int)size);
        if (went > 0) return JS_NewInt32(ctx, went);
        const int why = SSL_get_error(ssl, went);
        return why == SSL_ERROR_WANT_READ || why == SSL_ERROR_WANT_WRITE ? JS_NewInt32(ctx, 0) : wrong(ctx, "WRITE");
    }
    if (IS("feed")) return size == 0 || (size <= INT_MAX && BIO_write_all(t->in, bytes, size)) ? JS_UNDEFINED : JS_ThrowOutOfMemory(ctx);
    if (IS("protocols")) {
        if (t->is_server) return keep_bytes(&t->mine, &t->mine_size, bytes, size) ? JS_UNDEFINED : JS_ThrowOutOfMemory(ctx);
        return SSL_set_alpn_protos(ssl, bytes, size) == 0 ? JS_UNDEFINED : wrong(ctx, "ALPN");
    }
    if (IS("session is")) {
        const uint8_t *at = bytes;
        SSL_SESSION *session = d2i_SSL_SESSION(NULL, &at, (long)size);
        const int is_set = session && SSL_set_session(ssl, session);
        SSL_SESSION_free(session);
        return is_set ? JS_UNDEFINED : wrong(ctx, "SESSION");
    }
    if (IS("status is")) return SSL_set_ocsp_response(ssl, bytes, size) ? JS_UNDEFINED : wrong(ctx, "STATUS");
#undef IS
    return JS_ThrowTypeError(ctx, "tls: unknown");
}

JSValue serum_js_tls(JSContext *ctx, int argc, JSValueConst *argv) {
    const char *what = argc > 2 ? JS_ToCString(ctx, argv[1]) : NULL;
    if (!what) return argc > 2 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "tls: nothing given");
    JSValue out;
    if (!strcmp(what, "context")) out = new_context(ctx, argc, argv);
    else if (!strcmp(what, "store")) out = new_store(ctx, argv[2]);
    else if (!strcmp(what, "roots")) out = root_certificates(ctx);
    else if (!strcmp(what, "set")) out = set_context(ctx, argc, argv);
    else if (!strcmp(what, "wrap")) out = new_tls(ctx, argc, argv);
    else if (!strcmp(what, "tickets")) {
        struct Context *c = JS_GetOpaque2(ctx, argv[2], context_class);
        uint8_t keys[48];
        out = !c ? JS_EXCEPTION : SSL_CTX_get_tlsext_ticket_keys(c->ctx, keys, sizeof keys) ? bytes_of(ctx, keys, sizeof keys) : wrong(ctx, "TICKETS");
    } else if (!strcmp(what, "address")) {
        /* The same address is always written the same way. */
        const char *text = JS_ToCString(ctx, argv[2]);
        uint8_t bytes[16];
        char made[INET6_ADDRSTRLEN];
        const int family = text && inet_pton(AF_INET, text, bytes) == 1 ? AF_INET : text && inet_pton(AF_INET6, text, bytes) == 1 ? AF_INET6 : 0;
        out = !text ? JS_EXCEPTION : family && inet_ntop(family, bytes, made, sizeof made) ? JS_NewString(ctx, made) : JS_UNDEFINED;
        if (text) JS_FreeCString(ctx, text);
    } else if (!strcmp(what, "ciphers")) {
        SSL_CTX *all = SSL_CTX_new(TLS_method());
        out = JS_NewArray(ctx);
        if (all && SSL_CTX_set_cipher_list(all, "ALL")) {
            STACK_OF(SSL_CIPHER) *list = SSL_CTX_get_ciphers(all);
            for (size_t i = 0; i < sk_SSL_CIPHER_num(list); i++) JS_SetPropertyUint32(ctx, out, (uint32_t)i, JS_NewString(ctx, SSL_CIPHER_get_name(sk_SSL_CIPHER_value(list, i))));
        }
        SSL_CTX_free(all);
    } else if (!strcmp(what, "ask")) {
        struct Tls *t = JS_GetOpaque2(ctx, argv[2], tls_class);
        const char *word = t && argc > 3 ? JS_ToCString(ctx, argv[3]) : NULL;
        if (!t) out = JS_EXCEPTION;
        else if (!word) out = argc > 3 ? JS_EXCEPTION : JS_ThrowTypeError(ctx, "tls: nothing given");
        else if (!t->ssl) out = strcmp(word, "close") ? JS_ThrowTypeError(ctx, "tls: closed") : JS_UNDEFINED;
        else out = ask(ctx, t, word, argc, argv);
        if (word) JS_FreeCString(ctx, word);
    } else out = JS_ThrowTypeError(ctx, "tls: unknown");
    JS_FreeCString(ctx, what);
    return out;
}
