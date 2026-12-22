#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
VENDOR_ROOT=${VENDOR_ROOT:-"$ROOT/vendor-src"}
OUT=${OUT:-"$ROOT/out"}
STAGE="$OUT/payload-stage"
TARGET_REV=${TARGET_REV:-"r54p1"}
DEPLOY_MODE=${DEPLOY_MODE:-"magisk"}
INCLUDE_SELINUX=${INCLUDE_SELINUX:-true}
DELTA_ONLY=${DELTA_ONLY:-"true"}
ARTIFACT_NAME=${ARTIFACT_NAME:-"advan-x1-payload-${TARGET_REV}.zip"}
ZIP="$OUT/$ARTIFACT_NAME"

if [[ "$TARGET_REV" == "r54p1" ]]; then
  if [[ "$DELTA_ONLY" == "true" && -s "$ROOT/advan-x1-manifest-r54p1-delta.txt" ]]; then
    MANIFEST="$ROOT/advan-x1-manifest-r54p1-delta.txt"
  else
    MANIFEST="$ROOT/advan-x1-manifest-r54p1.txt"
  fi
  SELINUX_ZIP="$ROOT/advan-x1-selinuxr54.zip"
  TAR_SRC="$ROOT/eglr54.tar.xz"
  VER_CODE="5401"
else
  MANIFEST="$ROOT/advan-x1-manifest-r38p1.txt"
  SELINUX_ZIP="$ROOT/advan-x1-selinuxr38.zip"
  TAR_SRC="$ROOT/eglr38.tar.xz"
  VER_CODE="3801"
fi

[[ -s "$MANIFEST" ]] || { echo "Manifest tidak ditemukan: $MANIFEST" >&2; exit 2; }

rm -rf "$STAGE"
mkdir -p "$STAGE" "$OUT"

TEMP_EXTRACT=""
cleanup() {
  if [[ -n "$TEMP_EXTRACT" && -d "$TEMP_EXTRACT" ]]; then
    rm -rf "$TEMP_EXTRACT"
  fi
}
trap cleanup EXIT

if [[ ! -d "$VENDOR_ROOT" && -s "$TAR_SRC" ]]; then
  echo "==> Mengekstrak sumber library dari $TAR_SRC"
  TEMP_EXTRACT=$(mktemp -d)
  mkdir -p "$TEMP_EXTRACT/vendor/lib64"
  if command -v xz >/dev/null 2>&1; then
    tar -xJf "$TAR_SRC" -C "$TEMP_EXTRACT/vendor/lib64"
  else
    python3 -c "import tarfile; tarfile.open('$TAR_SRC', 'r:xz').extractall('$TEMP_EXTRACT/vendor/lib64')"
  fi
  VENDOR_ROOT="$TEMP_EXTRACT"
fi

echo "==> Verifikasi SHA-256 terhadap $MANIFEST"
if [[ -d "$VENDOR_ROOT" ]]; then
  while read -r expected relpath; do
    [[ -n "$expected" && -n "$relpath" ]] || continue
    src="${VENDOR_ROOT}${relpath}"
    [[ -s "$src" ]] || { echo "File hilang: $src" >&2; exit 3; }
    actual=$(sha256sum "$src" | awk '{print $1}')
    if [[ "$actual" != "$expected" ]]; then
      echo "SHA-256 mismatch pada $relpath: dapat $actual, harap $expected" >&2
      exit 4
    fi
  done < "$MANIFEST"
else
  echo "Peringatan: VENDOR_ROOT ($VENDOR_ROOT) dan $TAR_SRC belum ada; membuat kerangka paket dari metadata & manifest saja." >&2
fi

if [[ "$DEPLOY_MODE" == "magisk" ]]; then
  DEST_PREFIX="$STAGE/system/vendor"
  cat > "$STAGE/module.prop" <<EOF_PROP
id=advan_x1_mali_${TARGET_REV}
name=Advan X1 Mali-G57 ${TARGET_REV}$([[ "$TARGET_REV" == "r54p1" && "$DELTA_ONLY" == "true" ]] && echo " (Delta)" || true)
version=${TARGET_REV}$([[ "$TARGET_REV" == "r54p1" && "$DELTA_ONLY" == "true" ]] && echo "-delta" || true)
versionCode=${VER_CODE}
author=ilfaraketik1
description=Payload userspace Mali-G57 ${TARGET_REV} untuk MediaTek MT6789H (systemless overlay).
EOF_PROP

  cat > "$STAGE/customize.sh" <<'EOF_CUST'
#!/system/bin/sh
# Ensure proper permissions and SELinux contexts so SurfaceFlinger, Gralloc,
# Camera HAL, and apps can dlopen() vendor GPU libraries under enforcing SELinux.

if [ -d "/data/adb/modules/mali_panfrost_vk13" ] && [ ! -f "/data/adb/modules/mali_panfrost_vk13/disable" ]; then
  ui_print "! Peringatan: Modul mali_panfrost_vk13 terdeteksi aktif."
  ui_print "! Nonaktifkan mali_panfrost_vk13 agar tidak bentrok dengan Mali kbase r32p1."
fi

if [ -d "$MODPATH/system/vendor" ]; then
  set_perm_recursive "$MODPATH/system/vendor" 0 0 0755 0644 u:object_r:vendor_file:s0
  find "$MODPATH/system/vendor" -type f -name '*.so' | while read -r sofile; do
    set_perm "$sofile" 0 0 0644 u:object_r:same_process_hal_file:s0
  done
  if [ -d "$MODPATH/system/vendor/etc" ]; then
    set_perm_recursive "$MODPATH/system/vendor/etc" 0 0 0755 0644 u:object_r:vendor_configs_file:s0
  fi
  if [ -f "$MODPATH/system/vendor/etc/selinux/vendor_file_contexts" ]; then
    set_perm "$MODPATH/system/vendor/etc/selinux/vendor_file_contexts" 0 0 0644 u:object_r:file_contexts_file:s0
  fi
fi
EOF_CUST
  chmod 0755 "$STAGE/customize.sh"

  cat > "$STAGE/post-fs-data.sh" <<'EOF_POSTFS'
#!/system/bin/sh
MODDIR="${0%/*}"

# Re-apply SELinux labels at early boot (before voidzmount/overlay & surfaceflinger)
# to prevent avc: denied { read } with u:object_r:unlabeled:s0 or adb_data_file.
if [ -d "$MODDIR/system/vendor" ]; then
  chown -R 0:0 "$MODDIR/system/vendor" 2>/dev/null || true
  find "$MODDIR/system/vendor" -type d -exec chmod 0755 {} + 2>/dev/null || true
  find "$MODDIR/system/vendor" -type f -exec chmod 0644 {} + 2>/dev/null || true
  chcon -R u:object_r:vendor_file:s0 "$MODDIR/system/vendor" 2>/dev/null || true
  find "$MODDIR/system/vendor" -type f -name '*.so' -exec chcon u:object_r:same_process_hal_file:s0 {} + 2>/dev/null || true
  if [ -d "$MODDIR/system/vendor/etc" ]; then
    chcon -R u:object_r:vendor_configs_file:s0 "$MODDIR/system/vendor/etc" 2>/dev/null || true
  fi
  if [ -f "$MODDIR/system/vendor/etc/selinux/vendor_file_contexts" ]; then
    chcon u:object_r:file_contexts_file:s0 "$MODDIR/system/vendor/etc/selinux/vendor_file_contexts" 2>/dev/null || true
  fi
fi
EOF_POSTFS
  chmod 0755 "$STAGE/post-fs-data.sh"

  mkdir -p "$STAGE/META-INF/com/google/android"
  if [[ "$TARGET_REV" == "r54p1" ]]; then
    [[ -s "$ROOT/payload/file_contexts.add" ]] && cp "$ROOT/payload/file_contexts.add" "$STAGE/file_contexts.add"
    [[ -s "$ROOT/payload/egl-yuv-buckets.prop" ]] && cp "$ROOT/payload/egl-yuv-buckets.prop" "$STAGE/system.prop"
  fi
else
  DEST_PREFIX="$STAGE/vendor"
fi

mkdir -p "$DEST_PREFIX/lib64/egl/mt6789" "$DEST_PREFIX/lib64/hw/mt6789"

if [[ -d "$VENDOR_ROOT" ]]; then
  while read -r _ relpath; do
    [[ -n "$relpath" ]] || continue
    sub="${relpath#/vendor/}"
    install -D -m 0644 "${VENDOR_ROOT}${relpath}" "${DEST_PREFIX}/${sub}"
  done < "$MANIFEST"
fi

cp "$MANIFEST" "$STAGE/SHA256SUMS.txt"
cp "$ROOT/payload/payload-metadata.json" "$STAGE/payload-metadata.json"

if [[ "$INCLUDE_SELINUX" == "true" && -s "$SELINUX_ZIP" ]]; then
  if [[ "$TARGET_REV" == "r54p1" && "$DELTA_ONLY" == "true" && -s "$ROOT/etcr54-1.zip" ]]; then
    mkdir -p "$DEST_PREFIX/etc/selinux"
    python3 - "$ROOT/etcr54-1.zip" "$ROOT/payload/file_contexts.add" "$DEST_PREFIX/etc/selinux/vendor_file_contexts" <<'EOF_PY'
import sys, zipfile
etc_zip, add_file, out_file = sys.argv[1:4]
with zipfile.ZipFile(etc_zip) as z:
    base = z.read("etc/selinux/vendor_file_contexts").decode("utf-8")
lines = base.splitlines()
existing = set(l.strip() for l in lines if l.strip())
with open(add_file, "r", encoding="utf-8") as f:
    for raw in f:
        s = raw.strip()
        if s and s not in existing:
            lines.append(raw.rstrip("\n"))
            existing.add(s)
with open(out_file, "w", encoding="utf-8") as out:
    out.write("\n".join(lines) + "\n")
EOF_PY
  else
    mkdir -p "$STAGE/selinux"
    cp "$SELINUX_ZIP" "$STAGE/selinux/"
    if [[ "$TARGET_REV" == "r54p1" && -s "$ROOT/payload/file_contexts.add" ]]; then
      cp "$ROOT/payload/file_contexts.add" "$STAGE/selinux/file_contexts.add"
      python3 - "$SELINUX_ZIP" "$ROOT/payload/file_contexts.add" "$STAGE/selinux/vendor_file_contexts.merged" <<'EOF_PY'
import sys, zipfile
selinux_zip, add_file, out_file = sys.argv[1:4]
with zipfile.ZipFile(selinux_zip) as z:
    names = [n for n in z.namelist() if n.endswith("vendor_file_contexts")]
    base = z.read(names[0]).decode("utf-8") if names else ""
lines = base.splitlines()
existing = set(l.strip() for l in lines if l.strip())
with open(add_file, "r", encoding="utf-8") as f:
    for raw in f:
        s = raw.strip()
        if s and s not in existing:
            lines.append(raw.rstrip("\n"))
            existing.add(s)
with open(out_file, "w", encoding="utf-8") as out:
    out.write("\n".join(lines) + "\n")
EOF_PY
    fi
  fi
fi

rm -f "$ZIP"
(cd "$STAGE" && zip -X -q -r "$ZIP" .)
(cd "$OUT" && sha256sum "$ARTIFACT_NAME" > "${ARTIFACT_NAME}.sha256")
echo "Selesai: $ZIP"
cat "$OUT/${ARTIFACT_NAME}.sha256"
