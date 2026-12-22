# Advan X1 Payload — r54p1

Otomasi pengemasan, audit checksum SHA-256, dan konteks SELinux untuk payload grafis/vendor **Advan X1** (**MediaTek MT6789**, GPU **Mali-G57 2 cores `r0p1` `0x9093`**), dengan pembanding baseline `r38p1`.

## Ringkasan perangkat & sumber

- Firmware: r54p1 (userspace), kernel 5.10.276-g27693986
- kbase: r32p1-01eac0 (UK 11.38), GPU: Mali-G57 2 cores r0p1 0x9093
- ABI target: `arm64-v8a` (`vendor/lib64/`, seluruh 71/67 biner terverifikasi ELF64 AArch64)
- Manifest SHA-256: **71** file pada `r54p1` (`eglr54.tar.xz`), **67** file pada `r38p1` (`eglr38.tar.xz`) — 65 identik, 4 ditambah, 2 diubah, 0 dihapus
- `vendor/etc/`: 428 file pada `etcr54-1.zip` & `etcr38-1.zip` (427 identik, hanya `etc/selinux/vendor_file_contexts` yang berubah)
- `build.prop` delta: 12 YUV buckets (24 properti `ro.vendor.arm.egl.configs.*`) ditambahkan pada `buildr54.prop` (`payload/egl-yuv-buckets.prop`)
- SELinux policy version: `202504` (`genfs_labels_version: 202504`, identik byte-per-byte dengan `etc/selinux/*` di `etcr*-1.zip`)
- Konteks SELinux HAL: `u:object_r:same_process_hal_file:s0`

## Perubahan r38p1 → r54p1

### Library (`vendor/lib64/`)

- **Ditambahkan (4)**: `android.hardware.graphics.common-V6-ndk.so`, `libmtk_mali_user.so`, `libr54shim.so`, `vendor.mediatek.hardware.graphics-V1-ndk.so`
- **Diubah (2)**: `egl/mt6789/libGLES_mali.so` (42.4 MB → 51.4 MB), `libgpud.so` (108.8 KB → 463.0 KB)
- **Dihapus (0)** (`libladder.so` tetap ada pada kedua arsip)
- **Catatan sumber `eglr38.tar.xz`**: file `egl/libGLES_mali.so` di dalam `eglr38.tar.xz` sudah memiliki SHA-256 yang sama dengan `r54p1` (`83697701ce0c…`), sementara `egl/mt6789/libGLES_mali.so` adalah versi `r38p1` (`3a5cf2dda7e0…`).

### SELinux (`vendor_file_contexts`)

Dari 18 file pada `advan-x1-selinuxr38.zip` dan `advan-x1-selinuxr54.zip` (juga terverifikasi identik 0 diff dengan `etc/selinux/*` di `etcr38-1.zip` & `etcr54-1.zip`), 17 file identik byte-per-byte. Revisi `r54` menambahkan 3 aturan `same_process_hal_file` (tersimpan juga di `payload/file_contexts.add`):

- `/vendor/lib(64)?/libmtk_mali_user\.so`
- `/vendor/lib(64)?/libr54shim\.so`
- `/vendor/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so`

### Properti EGL YUV (`buildr54.prop` → `payload/egl-yuv-buckets.prop`)

`buildr54.prop` menambahkan 12 YUV bucket (`nv12`, `nv21`, `nv16`, `yuyv`, `y0l2`, `p010`, `p210`, `y210`, `y410`, `q410`, `yuv420`, `yvu420` `hal_format` & `recordable=true`) untuk pipeline kamera & recording pada `r54p1`. Properti ini ikut dikemas sebagai `system.prop` di dalam modul Magisk/KernelSU `r54p1`.

## Workflow GitHub Actions

Alur kerja dibagi menjadi dua tahap (mengikuti pola `mesa-advan-x1`):

1. **`.github/workflows/build.yml`** — *Android r54p1 library package (Advan X1)*
   - Mengekstrak `advan-x1-payload-r54p1.zip` (atau `eglr54.tar.xz` / `eglr38.tar.xz`).
   - Memverifikasi seluruh checksum SHA-256 terhadap `advan-x1-manifest-${REV}.txt`.
   - Memeriksa header ELF `arm64-v8a` serta daftar `DT_NEEDED` dan membuat diff SELinux `r38` vs `r54`.
   - Mengemas ulang menggunakan `scripts/package-payload.sh` (mode `magisk` overlay atau `vendor`) lalu mengunggah artifact `advan-x1-payload-${REV}`.
2. **`.github/workflows/publish-payload.yml`** — *Publish Payload Release*
   - Mengunduh artifact dari run sukses terbaru `build.yml` (atau `run_id` tertentu).
   - Memverifikasi `sha256sum -c advan-x1-payload-${REV}-packaged.zip.sha256`.
   - Membuat atau memperbarui GitHub Release berisi paket zip, checksum, manifest, `payload-metadata.json`, `file_contexts.add`, dan `egl-yuv-buckets.prop`.

## Struktur repositori

- `eglr54.tar.xz` / `eglr38.tar.xz` — arsip sumber 71/67 library `vendor/lib64/`
- `etcr54-1.zip` / `etcr38-1.zip` — arsip sumber 428 file `vendor/etc/`
- `buildr54.prop` / `buildr38.prop` — properti `vendor/build.prop` sumber
- `out/advan-x1-payload-r54p1.zip` & `.sha256` — paket **delta-only** Magisk/KernelSU `r54p1` (20.91 MB: 4 lib baru + 2 lib diubah + `vendor_file_contexts` + `system.prop` YUV; 65 lib & 427 file `etc/` identik dikecualikan)
- `out/advan-x1-payload-r38p1.zip` & `.sha256` — arsip baseline lengkap `r38p1`
- `advan-x1-manifest-r54p1-delta.txt` — manifest SHA-256 delta `r54p1` (6 entri baru & diubah)
- `advan-x1-manifest-r54p1.txt` / `advan-x1-manifest-r38p1.txt` — manifest SHA-256 lengkap (71 & 67 entri)
- `payload/egl-yuv-buckets.prop` — 12 YUV bucket (24 properti) tambahan untuk `r54p1`
- `payload/file_contexts.add` — tambahan aturan SELinux `same_process_hal_file` untuk `r54p1`
- `payload/payload-metadata.json` — metadata JSON perangkat, delta manifest, `etc`, `build.prop`, dan SELinux
- `advan-x1-selinuxr54.zip` / `advan-x1-selinuxr38.zip` — arsip kebijakan & konteks SELinux (identik dengan `etc/selinux/*`)
- `.github/workflows/build.yml` & `publish-payload.yml` — workflow verifikasi, pengemasan, & rilis GitHub
- `scripts/package-payload.sh` — skrip pengemas lokal (Magisk/KernelSU overlay atau repack `/vendor`)
- `docs/DEVICE.md` — dokumentasi target perangkat & catatan deployment
- `src/` & `server.ts` — aplikasi web **Advan X1 Payload** (**Ringkasan**, **Konfigurasi**, **Audit & Paket**, **Repositori**)

## Penggunaan lokal

Menjalankan aplikasi web (port `3000`):

```bash
npm install
npm run dev
```

Mengemas payload secara lokal lewat skrip:

```bash
export TARGET_REV=r54p1
export DEPLOY_MODE=magisk
export VENDOR_ROOT=./vendor-src
export INCLUDE_SELINUX=true
./scripts/package-payload.sh
```

## Catatan deployment

- Jika partisi `/vendor` bertipe `erofs` read-only, gunakan mode `magisk` (overlay systemless Magisk/KernelSU), bukan menyalin langsung ke `/vendor`.
- Pastikan seluruh library GPU dan shim memakai label `u:object_r:same_process_hal_file:s0`.
- Disediakan apa adanya untuk pengembangan device/ROM tanpa jaminan tersurat maupun tersirat.
