#!/usr/bin/env bash
# Builds css/styles.css from css/tailwind.css with the standalone Tailwind program.
# Downloads the pinned version into .tools/ (gitignored) the first time.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=v4.3.5
# SHA-256 of the release's sha256sums.txt. Update it together with VERSION.
SUMS_SHA256=60afad4b087abdde5b493a2a30fabee333661a0c63f0e05693763e915e8b4a8c

case "$(uname -s)" in
  Darwin) os=macos ;;
  Linux) os=linux ;;
  *) echo "Unsupported system" >&2; exit 1 ;;
esac
case "$(uname -m)" in
  arm64 | aarch64) arch=arm64 ;;
  *) arch=x64 ;;
esac

name="tailwindcss-$os-$arch"
tool=".tools/$name-$VERSION"

if [ ! -x "$tool" ]; then
  url="https://github.com/tailwindlabs/tailwindcss/releases/download/$VERSION"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL "$url/sha256sums.txt" -o "$tmp/sha256sums.txt"
  curl -fsSL "$url/$name" -o "$tmp/$name"
  (
    cd "$tmp"
    echo "$SUMS_SHA256  sha256sums.txt" | shasum -a 256 -c -
    grep -E "[ /]$name\$" sha256sums.txt | shasum -a 256 -c -
  )
  mkdir -p .tools
  chmod +x "$tmp/$name"
  mv "$tmp/$name" "$tool"
fi

"$tool" --input css/tailwind.css --output css/styles.css --minify
