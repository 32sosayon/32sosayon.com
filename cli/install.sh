#!/usr/bin/env sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
TARGET_DIR="$HOME/.local/bin"
mkdir -p "$TARGET_DIR"

ln -sf "$SCRIPT_DIR/32ai" "$TARGET_DIR/32ai"
chmod +x "$SCRIPT_DIR/32ai" "$SCRIPT_DIR/32ai.py"

printf '%s\n' "32AI instalado en $TARGET_DIR/32ai"
case ":$PATH:" in
  *":$TARGET_DIR:"*) ;;
  *)
    printf '%s\n' "Agrega esto a tu shell si hace falta:"
    printf '%s\n' "export PATH=\"$HOME/.local/bin:$PATH\""
    ;;
esac

printf '%s\n' "Prueba: 32ai health"
