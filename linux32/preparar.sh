#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
npm --cache "$tmp/npm-cache" --prefix "$tmp" pack v86@0.5.494 --pack-destination "$tmp" --ignore-scripts --fetch-timeout=20000 --fetch-retries=1 >/dev/null
echo 'dca62ce13eed80cb3733251103c3770d3ef6e778bdff73cde429b885efef95d4  v86-0.5.494.tgz' | (cd "$tmp"; sha256sum -c -)
tar -xzf "$tmp/v86-0.5.494.tgz" -C "$tmp"
curl -fLsS --max-time 40 https://copy.sh/v86/images/linux4.iso -o "$tmp/linux4.iso"
curl -fLsS --max-time 20 https://raw.githubusercontent.com/copy/v86/3d290f2fcdde31e41a70374fc87fc6ba19bc6849/bios/seabios.bin -o "$tmp/seabios.bin"
curl -fLsS --max-time 20 https://raw.githubusercontent.com/copy/v86/3d290f2fcdde31e41a70374fc87fc6ba19bc6849/bios/vgabios.bin -o "$tmp/vgabios.bin"
(cd "$tmp"; sha256sum -c <<'HASH'
cb403835be0d857191cdeb86efc8d559b94a787d6fcb57e0a04667296405c223  linux4.iso
73e3f359102e3a9982c35fce98eb7cd08f18303ac7f1ba6ebfbe6cdc1c244d98  seabios.bin
a4bc0d80cc3ca028c73dafa8fee396b8d054ce87ebd8abfbd31b06b437607880  vgabios.bin
HASH
)
mkdir -p vendor
cp "$tmp/package/build/"{libv86.mjs,v86.wasm,v86-fallback.wasm} "$tmp/"{linux4.iso,seabios.bin,vgabios.bin} vendor/
cp "$tmp/package/LICENSE" vendor/LICENSE-v86.txt
echo 'Archivos comprobados y disponibles localmente; no se ha publicado nada.'
