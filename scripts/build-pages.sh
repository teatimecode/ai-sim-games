#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$ROOT/dist"
GAME="$ROOT/games/aircraft-manufacturer"
DEST="$DIST/games/aircraft-manufacturer"

rm -rf "$DIST"
mkdir -p "$DIST/games/fifths-ring" "$DEST/scene" "$DEST/assets"

cp "$ROOT/site/index.html" "$ROOT/site/site.css" "$DIST/"
cp -R "$ROOT/games/fifths-ring/app/." "$DIST/games/fifths-ring/"

# 适航：整个游戏目录进 dist（qa/ docs/ 与 *.md 除外）。
# 旧版写死文件清单，后加的 gantt-links.js / lin.js / a11y.js / assets/ 全部漏发，线上 404。
cp -R "$GAME/." "$DEST/"
rm -rf "$DEST/qa" "$DEST/docs"
find "$DEST" -name '*.md' -delete
find "$DEST" -name '.*' -delete

# 防御：index.html 里引用的本地 js/css 必须真的进了 dist
grep -oE '(src|href)="[^\":]+"' "$GAME/index.html" | sed -E 's/^[a-z]+="//; s/"$//' > "$DIST/.refs.tmp" || true
missing=0
while IFS= read -r ref; do
  [ -z "$ref" ] && continue
  case "$ref" in
    \#*|data:*|http:*|https:*|mailto:*) continue ;;
  esac
  file="$DEST/${ref%%\?*}"
  if [ ! -f "$file" ]; then
    echo "ERROR: $ref referenced by index.html but missing in dist" >&2
    missing=1
  fi
done < "$DIST/.refs.tmp"
rm -f "$DIST/.refs.tmp"
[ "$missing" -eq 0 ] || exit 1

touch "$DIST/.nojekyll"

# GitHub Pages serves this file for unknown routes. Returning to the collection
# is more useful than exposing a bare platform 404.
cp "$ROOT/site/404.html" "$DIST/404.html"

echo "GitHub Pages site built at $DIST"
find "$DIST" -type f | sort
