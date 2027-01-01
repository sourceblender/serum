/* RS256 over AWS-LC: signs with a PEM private key, and checks a signature with a public one. Nothing is kept between
 * calls. */

#include <limits.h>
#include <stddef.h>
#include <stdint.h>

#include <openssl/bio.h>
#include <openssl/bn.h>
#include <openssl/digest.h>
#include <openssl/err.h>
#include <openssl/evp.h>
#include <openssl/pem.h>
#include <openssl/rsa.h>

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

/* A public key with fewer bits than this is refused. */
#define LEAST_BITS 2048

/* 1 when `sig` is the signature of `msg` by the key of modulus `n` and exponent `e` (both big-endian), or else 0. */
int32_t serum_rs256_verify(
    const uint8_t *n, size_t n_len,
    const uint8_t *e, size_t e_len,
    const uint8_t *msg, size_t msg_len,
    const uint8_t *sig, size_t sig_len
) {
    int32_t result = 0;
    BIGNUM *modulus = NULL;
    BIGNUM *exponent = NULL;
    RSA *rsa = NULL;
    EVP_PKEY *key = NULL;
    EVP_MD_CTX *ctx = NULL;

    ERR_clear_error();
    if (n == NULL || n_len == 0 || e == NULL || e_len == 0 || msg == NULL || sig == NULL || sig_len == 0) goto done;
    modulus = BN_bin2bn(n, n_len, NULL);
    exponent = BN_bin2bn(e, e_len, NULL);
    rsa = RSA_new();
    key = EVP_PKEY_new();
    ctx = EVP_MD_CTX_new();
    if (modulus == NULL || exponent == NULL || rsa == NULL || key == NULL || ctx == NULL) goto done;
    if (BN_num_bits(modulus) < LEAST_BITS) goto done;
    if (RSA_set0_key(rsa, modulus, exponent, NULL) != 1) goto done;
    /* They belong to `rsa` now. */
    modulus = NULL;
    exponent = NULL;
    if (EVP_PKEY_set1_RSA(key, rsa) != 1) goto done;
    if (EVP_DigestVerifyInit(ctx, NULL, EVP_sha256(), NULL, key) != 1) goto done;
    if (EVP_DigestVerify(ctx, sig, sig_len, msg, msg_len) != 1) goto done;
    result = 1;

done:
    EVP_MD_CTX_free(ctx);
    EVP_PKEY_free(key);
    RSA_free(rsa);
    BN_free(exponent);
    BN_free(modulus);
    ERR_clear_error();
    return result;
}
