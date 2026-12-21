#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
VENDOR_ROOT=${VENDOR_ROOT:-"$ROOT/vendor-src"}
OUT=${OUT:-"$ROOT/out"}
STAGE="$OUT/payload-stage"
TARGET_REV=${TARGET_REV:-"r54p1"}
DEPLOY_MODE=${DEPLOY_MODE:-"magisk"}
INCLUDE_SELINUX=${INCLUDE_SELINUX:-true}
ARTIFACT_NAME=${ARTIFACT_NAME:-"advan-x1-payload-${TARGET_REV}.zip"}
ZIP="$OUT/$ARTIFACT_NAME"

if [[ "$TARGET_REV" == "r54p1" ]]; then
  MANIFEST="$ROOT/advan-x1-manifest-r54p1.txt"
  SELINUX_ZIP="$ROOT/advan-x1-selinuxr54.zip"
else
  MANIFEST="$ROOT/advan-x1-manifest-r38p1.txt"
  SELINUX_ZIP="$ROOT/advan-x1-selinuxr38.zip"
fi

[[ -s "$MANIFEST" ]] || { echo "Manifest tidak ditemukan: $MANIFEST" >&2; exit 2; }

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
  echo "Peringatan: VENDOR_ROOT ($VENDOR_ROOT) belum ada; membuat kerangka paket dari metadata & manifest saja." >&2
fi

rm -rf "$STAGE"
mkdir -p "$STAGE" "$OUT"

if [[ "$DEPLOY_MODE" == "magisk" ]]; then
  DEST_PREFIX="$STAGE/system/vendor"
  cat > "$STAGE/module.prop" <<EOF_PROP
id=advan_x1_mali_${TARGET_REV}
name=Advan X1 Mali-G57 ${TARGET_REV}
version=${TARGET_REV}
versionCode=5401
author=ilfaraketik1
description=Payload userspace Mali-G57 ${TARGET_REV} untuk MediaTek MT6789 (systemless overlay).
EOF_PROP
  mkdir -p "$STAGE/META-INF/com/google/android"
  cp "$ROOT/payload/file_contexts.add" "$STAGE/file_contexts.add"
else
  DEST_PREFIX="$STAGE/vendor"
fi

mkdir -p "$DEST_PREFIX/lib64/egl/mt6789" "$DEST_PREFIX/lib64/hw/mt6789" "$DEST_PREFIX/lib64/mt6789"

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
  mkdir -p "$STAGE/selinux"
  cp "$SELINUX_ZIP" "$STAGE/selinux/"
  if [[ "$TARGET_REV" == "r54p1" && -s "$ROOT/payload/file_contexts.add" ]]; then
    cp "$ROOT/payload/file_contexts.add" "$STAGE/selinux/file_contexts.add"
  fi
fi

rm -f "$ZIP"
(cd "$STAGE" && zip -X -q -r "$ZIP" .)
(cd "$OUT" && sha256sum "$ARTIFACT_NAME" > "${ARTIFACT_NAME}.sha256")
echo "Selesai: $ZIP"
cat "$OUT/${ARTIFACT_NAME}.sha256"
