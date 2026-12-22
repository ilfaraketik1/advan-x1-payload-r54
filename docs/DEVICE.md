# Perangkat Target & Payload — Advan X1 (r54p1)

Dokumen ini merangkum spesifikasi target, struktur paket payload `r54p1`, perubahan dari baseline `r38p1`, dan aturan label SELinux yang terverifikasi dari repositori ini.

## Identitas Hardware & Firmware

| Properti | Nilai terverifikasi |
| --- | --- |
| Perangkat | Advan X1 |
| Platform / SoC | MediaTek `mt6789` |
| GPU | Mali-G57 2 cores `r0p1` `0x9093` |
| Firmware (userspace) | `r54p1` (baseline pembanding: `r38p1`) |
| Kernel | `5.10.276-g27693986` |
| Mali KBASE DDK | `r32p1-01eac0 (UK 11.38)` |
| ABI payload | `arm64-v8a` (`vendor/lib64/`) |
| Jumlah library | 71 file (`r54p1`, `eglr54.tar.xz`) vs 67 file (`r38p1`, `eglr38.tar.xz`) |
| Jumlah file `vendor/etc/` | 428 file (`etcr54-1.zip` & `etcr38-1.zip`, 1 file berubah) |
| Delta `build.prop` | +12 YUV buckets (24 properti `ro.vendor.arm.egl.configs.*`) |
| SELinux policy version | `202504` (`genfs_labels_version`: `202504`) |
| Konteks SELinux HAL | `u:object_r:same_process_hal_file:s0` |
| Android / Build ID | Android 16 (SDK 36.1) · `BP4A.251205.006` · Security patch `2025-04-05` |

## Ringkasan Delta r38p1 → r54p1

- **Ditambahkan (4 library)**:
  - `/vendor/lib64/android.hardware.graphics.common-V6-ndk.so`
  - `/vendor/lib64/libmtk_mali_user.so`
  - `/vendor/lib64/libr54shim.so`
  - `/vendor/lib64/vendor.mediatek.hardware.graphics-V1-ndk.so`
- **Diubah (2 library)**:
  - `/vendor/lib64/egl/mt6789/libGLES_mali.so` (42.4 MB → 51.4 MB)
  - `/vendor/lib64/libgpud.so` (108.8 KB → 463.0 KB)
- **Dihapus (0 library)**: `libladder.so` tetap ada pada kedua arsip (`caab4db814c4…`).
- **Identik**: 65 library lainnya memiliki SHA-256 yang sama persis.
- **Catatan `eglr38.tar.xz`**: `/vendor/lib64/egl/libGLES_mali.so` di dalam `eglr38.tar.xz` memiliki hash yang sama dengan `r54p1` (`83697701ce0c…`), sedangkan `/vendor/lib64/egl/mt6789/libGLES_mali.so` menyimpan biner `r38p1` (`3a5cf2dda7e0…`).

## Perubahan SELinux (`vendor_file_contexts`)

Dari 18 file di dalam `advan-x1-selinuxr38.zip` dan `advan-x1-selinuxr54.zip` (terverifikasi 0 diff terhadap `etc/selinux/*` di `etcr38-1.zip` dan `etcr54-1.zip`), **17 file identik byte-per-byte**. Satu-satunya perbedaan adalah penambahan 3 aturan `same_process_hal_file` pada `vendor_file_contexts` untuk library pendamping `r54p1`:

```text
/vendor/lib(64)?/libmtk_mali_user\.so                          u:object_r:same_process_hal_file:s0
/vendor/lib(64)?/libr54shim\.so                                u:object_r:same_process_hal_file:s0
/vendor/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so u:object_r:same_process_hal_file:s0
```

## Properti EGL YUV (`buildr54.prop`)

File `payload/egl-yuv-buckets.prop` menyimpan 12 YUV bucket (24 properti `hal_format` & `recordable=true`: `nv12`, `nv21`, `nv16`, `yuyv`, `y0l2`, `p010`, `p210`, `y210`, `y410`, `q410`, `yuv420`, `yvu420`) yang ditambahkan pada `buildr54.prop` dan otomatis dikemas sebagai `system.prop` di paket Magisk/KernelSU `r54p1`.

## Catatan Deployment

- Gunakan modul overlay systemless (Magisk / KernelSU) jika partisi `/vendor` bertipe `erofs` read-only. Skrip `scripts/package-payload.sh` kini menyertakan `customize.sh` dan `post-fs-data.sh` untuk menerapkan `u:object_r:same_process_hal_file:s0` sebelum `surfaceflinger` dan `vendor.gralloc-4-0` berjalan.
- Pastikan seluruh library GPU dan shim (termasuk `android.hardware.graphics.common-V6-ndk.so` dan `egl/mt6789/libGLES_mali.so`) berlabel `u:object_r:same_process_hal_file:s0`. Jika file pada partisi `/vendor` (`erofs`) berlabel `u:object_r:unlabeled:s0`, `surfaceflinger` dan `gralloc` akan crash saat boot; rebuild `vendor.img` dengan `vendor_file_contexts.merged` (`payload/file_contexts.add`) atau pasang modul delta KernelSU/Magisk yang sudah menjalankan `chcon` di `post-fs-data.sh`.
- Nonaktifkan modul GPU lain yang bentrok dengan Mali kbase `r32p1-01eac0` (seperti `mali_panfrost_vk13`) sebelum boot.
- Selalu verifikasi file dengan `sha256sum -c advan-x1-manifest-r54p1.txt` dan `sha256sum -c advan-x1-payload-r54p1.zip.sha256` sebelum pemasangan.
