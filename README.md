# Advan X1 Payload — r54p1

Otomasi pengemasan, audit checksum SHA-256, dan konteks SELinux untuk payload grafis/vendor **Advan X1** (**MediaTek MT6789**, GPU **Mali-G57 2 cores `r0p1` `0x9093`**), dengan pembanding baseline `r38p1`.

## Ringkasan perangkat & sumber

- Firmware: r54p1 (userspace), kernel 5.10.276-g27693986
- kbase: r32p1-01eac0 (UK 11.38), GPU: Mali-G57 2 cores r0p1 0x9093
- ABI target: `arm64-v8a` (`vendor/lib64/`)
- Manifest SHA-256: 41 file pada `r54p1`, 37 file pada `r38p1` (34 identik, 5 ditambah, 2 diubah, 1 dihapus)
- SELinux policy version: `202504` (`genfs_labels_version: 202504`)
- Konteks SELinux HAL: `u:object_r:same_process_hal_file:s0`

## Perubahan r38p1 → r54p1

### Library (`vendor/lib64/`)

- **Ditambahkan (5)**: `android.hardware.graphics.allocator-V2-ndk.so`, `android.hardware.graphics.common-V6-ndk.so`, `libmtk_mali_user.so`, `libr54shim.so`, `vendor.mediatek.hardware.graphics-V1-ndk.so`
- **Diubah (2)**: `egl/mt6789/libGLES_mali.so`, `libgpud.so`
- **Dihapus (1)**: `libladder.so`

### SELinux (`vendor_file_contexts`)

Dari 18 file pada `advan-x1-selinuxr38.zip` dan `advan-x1-selinuxr54.zip`, 17 file identik byte-per-byte. Revisi `r54` menambahkan 3 aturan `same_process_hal_file` (tersimpan juga di `payload/file_contexts.add`):

- `/vendor/lib(64)?/libmtk_mali_user\.so`
- `/vendor/lib(64)?/libr54shim\.so`
- `/vendor/lib(64)?/vendor\.mediatek\.hardware\.graphics-V1-ndk\.so`

## Workflow GitHub Actions

Alur kerja dibagi menjadi dua tahap (mengikuti pola `mesa-advan-x1`):

1. **`.github/workflows/build.yml`** — *Android r54p1 library package (Advan X1)*
   - Mengekstrak `advan-x1-payload-r54p1.zip` (atau `r38p1`), mendukung struktur `advan-x1-payload-r54p1/vendor/` maupun `vendor/`.
   - Memverifikasi seluruh checksum SHA-256 terhadap `advan-x1-manifest-${REV}.txt`.
   - Memeriksa header ELF `arm64-v8a` serta daftar `DT_NEEDED` dan membuat diff SELinux `r38` vs `r54`.
   - Mengemas ulang menggunakan `scripts/package-payload.sh` (mode `magisk` overlay atau `vendor`) lalu mengunggah artifact `advan-x1-payload-${REV}`.
2. **`.github/workflows/publish-payload.yml`** — *Publish Payload Release*
   - Mengunduh artifact dari run sukses terbaru `build.yml` (atau `run_id` tertentu).
   - Memverifikasi `sha256sum -c advan-x1-payload-${REV}-packaged.zip.sha256`.
   - Membuat atau memperbarui GitHub Release berisi paket zip, checksum, manifest, `payload-metadata.json`, dan `file_contexts.add`.

## Struktur repositori

- `.github/workflows/build.yml` — workflow verifikasi & pengemasan library `r54p1` / `r38p1`
- `.github/workflows/publish-payload.yml` — workflow rilis GitHub dari artifact `build.yml`
- `scripts/package-payload.sh` — skrip pengemas lokal (Magisk/KernelSU overlay atau repack `/vendor`)
- `payload/file_contexts.add` — tambahan aturan SELinux `same_process_hal_file` untuk `r54p1`
- `payload/payload-metadata.json` — metadata JSON perangkat, delta manifest, dan SELinux
- `docs/DEVICE.md` — dokumentasi target perangkat & catatan deployment
- `advan-x1-manifest-r54p1.txt` / `advan-x1-manifest-r38p1.txt` — manifest SHA-256 library
- `advan-x1-selinuxr54.zip` / `advan-x1-selinuxr38.zip` — arsip kebijakan & konteks SELinux
- `advan-x1-payload-r54p1.zip` / `advan-x1-payload-r38p1.zip` — arsip payload library biner (di repositori GitHub)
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
