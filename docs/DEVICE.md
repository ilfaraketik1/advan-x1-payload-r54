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
| Jumlah library | 41 file (`r54p1`) vs 37 file (`r38p1`) |
| SELinux policy version | `202504` (`genfs_labels_version`: `202504`) |
| Konteks SELinux HAL | `u:object_r:same_process_hal_file:s0` |

## Ringkasan Delta r38p1 → r54p1

- **Ditambahkan (5 library)**:
  - `/vendor/lib64/android.hardware.graphics.allocator-V2-ndk.so`
  - `/vendor/lib64/android.hardware.graphics.common-V6-ndk.so`
  - `/vendor/lib64/libmtk_mali_user.so`
  - `/vendor/lib64/libr54shim.so`
  - `/vendor/lib64/vendor.mediatek.hardware.graphics-V1-ndk.so`
- **Diubah (2 library)**:
  - `/vendor/lib64/egl/mt6789/libGLES_mali.so`
  - `/vendor/lib64/libgpud.so`
- **Dihapus (1 library)**:
  - `/vendor/lib64/libladder.so`
- **Identik**: 34 library lainnya memiliki SHA-256 yang sama persis.

## Perubahan SELinux (`vendor_file_contexts`)

Dari 18 file di dalam `advan-x1-selinuxr38.zip` dan `advan-x1-selinuxr54.zip`, **17 file identik byte-per-byte**. Satu-satunya perbedaan adalah penambahan 3 aturan `same_process_hal_file` pada `vendor_file_contexts` untuk library pendamping `r54p1`:

```text
/vendor/lib(64)?/libmtk_mali_user\.so                          u:object_r:same_process_hal_file:s0
/vendor/lib(64)?/libr54shim\.so                                u:object_r:same_process_hal_file:s0
/vendor/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so u:object_r:same_process_hal_file:s0
```

## Catatan Deployment

- Gunakan modul overlay systemless (Magisk / KernelSU) jika partisi `/vendor` bertipe `erofs` read-only.
- Pastikan seluruh library GPU dan shim berlabel `u:object_r:same_process_hal_file:s0` agar dapat di-`dlopen` ke proses aplikasi dan `surfaceflinger`.
- Selalu verifikasi file dengan `sha256sum -c advan-x1-manifest-r54p1.txt` sebelum repack atau pemasangan.
