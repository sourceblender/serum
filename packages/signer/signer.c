/* RS256 over AWS-LC: loads a PEM private key and signs with it. Nothing is kept between calls. */

#include <limits.h>
#include <stddef.h>
#include <stdint.h>

#include <openssl/bio.h>
#include <openssl/digest.h>
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/pem.h>

#ifndef OPENSSL_IS_AWSLC
#error "serum.signer requires AWS-LC headers"
#endif

/* An encrypted key is refused. Without this, AWS-LC's own callback decides. */
static int no_password(char *buf, int size, int rwflag, void *u) {
    (void)buf;
    (void)size;
    (void)rwflag;
    (void)u;
    return -1;
}

/* The length of the signature in `out`, or -1. */
int32_t serum_rs256_sign(
    const uint8_t *pem, size_t pem_len,
    const uint8_t *msg, size_t msg_len,
    uint8_t *out, size_t out_len
) {
    int32_t result = -1;
    size_t len = out_len;
    BIO *bio = NULL;
    EVP_PKEY *key = NULL;
    EVP_MD_CTX *ctx = NULL;

    ERR_clear_error();
    if (pem == NULL || pem_len == 0 || pem_len > INT_MAX || msg == NULL || out == NULL) goto done;
    bio = BIO_new_mem_buf(pem, (int)pem_len);
    if (bio == NULL) goto done;
    key = PEM_read_bio_PrivateKey(bio, NULL, no_password, NULL);
    if (key == NULL || EVP_PKEY_id(key) != EVP_PKEY_RSA) goto done;
    if ((size_t)EVP_PKEY_size(key) > out_len) goto done;
    ctx = EVP_MD_CTX_new();
    if (ctx == NULL) goto done;
    /* PKCS #1 v1.5 is the default padding of an RSA key. */
    if (EVP_DigestSignInit(ctx, NULL, EVP_sha256(), NULL, key) != 1) goto done;
    if (EVP_DigestSign(ctx, out, &len, msg, msg_len) != 1) goto done;
    result = (int32_t)len;

done:
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    BIO_free(bio);
    ERR_clear_error();
    return result;
}
