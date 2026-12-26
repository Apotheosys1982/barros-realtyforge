#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.hermes/node/bin:/opt/homebrew/bin:$PATH"
[[ -f dist/app.js ]] || npm run build
exec node serve.mjs --open
