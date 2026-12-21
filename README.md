# Advan X1 payload — r54p1

Graphics/vendor payload extracted from Advan X1 firmware version r54p1, targeting the MediaTek mt6789 Mali-G57 stack.

## Source

- Firmware: r54p1 (userspace), kernel 5.10.276-g27693986
- kbase: r32p1-01eac0 (UK 11.38), GPU: Mali-G57 2 cores r0p1 0x9093
- SHA-256 manifest verified for all 41 library files

## Layout

- `vendor/lib64` — graphics HAL, gralloc, EGL and MediaTek libraries
- `vendor/lib64/egl` / `vendor/lib64/egl/mt6789` — Mali GLES driver
- `vendor/lib64/hw/mt6789` — Mali Vulkan driver
- `vendor/lib64/mt6789` — platform-specific libraries (dpframework, aiselector, pq_prot)
- `info.txt`, `contexts.txt`, `symlinks.txt`, `file_contexts.add` — payload metadata

Provided as-is for device/ROM development. No warranty is expressed or implied.
