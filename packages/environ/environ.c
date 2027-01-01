#define _POSIX_C_SOURCE 200112L
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

/* 0 when `name` is `value` from now on. Blood's text has no byte that ends it, as C's does. */
int32_t serum_set_variable(const uint8_t *name, uint64_t name_len, const uint8_t *value, uint64_t value_len) {
    char *pair = malloc(name_len + value_len + 2);
    if (pair == NULL) return -1;
    memcpy(pair, name, name_len);
    pair[name_len] = 0;
    memcpy(pair + name_len + 1, value, value_len);
    pair[name_len + 1 + value_len] = 0;
    int failed = setenv(pair, pair + name_len + 1, 1);
    free(pair);
    return failed;
}

/* 0 when `name` is gone from now on. */
int32_t serum_unset_variable(const uint8_t *name, uint64_t name_len) {
    char *text = malloc(name_len + 1);
    if (text == NULL) return -1;
    memcpy(text, name, name_len);
    text[name_len] = 0;
    int failed = unsetenv(text);
    free(text);
    return failed;
}
