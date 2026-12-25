#!/usr/bin/env bash
# Start the NITA After Hours server and print a public Cloudflare link (https://xxxx.trycloudflare.com).
# Linux and macOS. Downloads cloudflared next to this script if it is not installed.
# Usage: ./share.sh        (Ctrl+C stops the server and closes the link)
set -euo pipefail
cd "$(dirname "$0")"

PY=""
for c in python3.13 python3.12 python3.11 python3 python; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(sys.version_info < (3, 11))'; then PY="$c"; break; fi
done
[ -n "$PY" ] || { echo "Python 3.11 or newer is required." >&2; exit 1; }

if [[ " $* " != *" --backup "* ]] && ! command -v cloudflared >/dev/null 2>&1; then
  mkdir -p .bin
  if [ ! -x .bin/cloudflared ]; then
    os=$(uname -s); arch=$(uname -m)
    case "$arch" in x86_64|amd64) arch=amd64 ;; aarch64|arm64) arch=arm64 ;; armv7l|armv6l) arch=arm ;; i386|i686) arch=386 ;;
      *) echo "Unsupported CPU: $arch" >&2; exit 1 ;; esac
    base=https://github.com/cloudflare/cloudflared/releases/latest/download
    echo "Downloading cloudflared ($os/$arch)..."
    case "$os" in
      Linux)  curl -fL --progress-bar -o .bin/cloudflared "$base/cloudflared-linux-$arch" ;;
      Darwin) curl -fL --progress-bar "$base/cloudflared-darwin-$arch.tgz" | tar -xz -C .bin ;;
      *) echo "Unsupported OS: $os (on Windows use share.ps1)" >&2; exit 1 ;;
    esac
    chmod +x .bin/cloudflared
  fi
  export PATH="$PWD/.bin:$PATH"
fi

export PORT=$("$PY" -c '
import socket
for p in range(8765, 8800):
    s = socket.socket()
    try: s.bind(("127.0.0.1", p)); print(p); break
    except OSError: pass
    finally: s.close()
')
[ "$PORT" = 8765 ] || echo "Port 8765 is busy (another copy may be running), using port $PORT."
echo "Starting server; the public link appears below in a few seconds."
exec "$PY" -B -u share.py "$@"
