#include <stdint.h>

#ifdef __APPLE__
#include <CoreGraphics/CoreGraphics.h>

int32_t serum_shift_is_held(void) {
    return (CGEventSourceFlagsState(kCGEventSourceStateCombinedSessionState) & kCGEventFlagMaskShift) != 0;
}
#else
int32_t serum_shift_is_held(void) { return 0; }
#endif
