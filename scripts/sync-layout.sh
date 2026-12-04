#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VERSION="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("mod.json","utf8")).version)')"
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
  echo "Invalid semver in mod.json: $VERSION" >&2
  exit 1
fi

node tests/world-data.test.mjs
node tests/creatures.test.mjs
node tests/npcs.test.mjs
node --experimental-vm-modules tests/agents.test.mjs
node --experimental-vm-modules tests/inventory.test.mjs
node --experimental-vm-modules tests/persistence.test.mjs
node --experimental-vm-modules tests/fishing.test.mjs
herdr-app check "$ROOT"
herdr-app check "$ROOT/mods/sekai-toast"

install_toast() {
  local base="$1" layout="$1/layouts/sekai.json"
  mkdir -p "$base/mods/sekai-toast"
  cp "$ROOT/mods/sekai-toast/"{main.js,mod.json} "$base/mods/sekai-toast/"
  if [[ -f "$layout" ]]; then
    node -e 'const fs=require("fs"), p=process.argv[1], l=JSON.parse(fs.readFileSync(p)); l.toast="sekai-toast"; fs.writeFileSync(p,JSON.stringify(l,null,2)+"\n");' "$layout"
  fi
}
install_toast "$HOME/.config/herdr-app"

mkdir -p "$HOME/.config/herdr-app/mods/sekai"
cp *.js mod.json "$HOME/.config/herdr-app/mods/sekai/"
cp -R assets "$HOME/.config/herdr-app/mods/sekai/"
herdr-app check "$HOME/.config/herdr-app/mods/sekai"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
gh repo clone vaaldy/sekai-layout "$TMP/sekai-layout" -- --depth 1
rm -rf "$TMP/sekai-layout/mods/sekai/assets"
cp *.js mod.json "$TMP/sekai-layout/mods/sekai/"
cp -R assets "$TMP/sekai-layout/mods/sekai/"
install_toast "$TMP/sekai-layout"
cd "$TMP/sekai-layout"
git add mods/sekai mods/sekai-toast layouts/sekai.json
if ! git diff --cached --quiet; then
  git commit -m "[chore] [world] sync sekai v${VERSION}"
  git push origin main
  echo "Synced vaaldy/sekai-layout to v${VERSION}"
else
  echo "vaaldy/sekai-layout already up to date (v${VERSION})"
fi
