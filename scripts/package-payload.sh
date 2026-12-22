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
    python3 -c "import zipfile; z=zipfile.ZipFile('$ROOT/etcr54-1.zip'); open('$DEST_PREFIX/etc/selinux/vendor_file_contexts','wb').write(z.read('etc/selinux/vendor_file_contexts'))"
  else
    mkdir -p "$STAGE/selinux"
    cp "$SELINUX_ZIP" "$STAGE/selinux/"
    if [[ "$TARGET_REV" == "r54p1" && -s "$ROOT/payload/file_contexts.add" ]]; then
      cp "$ROOT/payload/file_contexts.add" "$STAGE/selinux/file_contexts.add"
    fi
  fi
fi

rm -f "$ZIP"
(cd "$STAGE" && zip -X -q -r "$ZIP" .)
(cd "$OUT" && sha256sum "$ARTIFACT_NAME" > "${ARTIFACT_NAME}.sha256")
echo "Selesai: $ZIP"
cat "$OUT/${ARTIFACT_NAME}.sha256"
