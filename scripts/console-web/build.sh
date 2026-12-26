#!/usr/bin/env bash
# Build the console's OS and games for the console page (/console/) and write them to static/console/web/.
#
#   scripts/console-web/build.sh [sdk ref]
#
# Needs: the Emscripten SDK (emsdk 6.0.12, as in 32blit-sdk's CI) activated, CMake,
# and the 32blit tools (pip install 32blit). The SDK ref defaults to master.
# How the page runs them: https://sdk.chilichip.eu/guides/web-console/
set -euo pipefail

SDK_REF="${1:-master}"
# repository and the id the page uses
GAMES=(
  "chili-space-fighter space-fighter"
  "chili-snake snek"
  "chili-tetris tetris"
  "chili-minesweeper minesweeper"
  "chili-city city"
  "chili-game-of-life game-of-life"
)

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/static/console/web"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

command -v emcmake >/dev/null || { echo "Activate the Emscripten SDK first (source emsdk_env.sh)" >&2; exit 1; }
command -v 32blit >/dev/null || { echo "Install the 32blit tools first (pip install 32blit)" >&2; exit 1; }

git clone --quiet --depth 1 --branch "$SDK_REF" https://github.com/chili-chip/32blit-sdk "$WORK/sdk"

# The OS
emcmake cmake -S "$WORK/sdk" -B "$WORK/os" -DCMAKE_BUILD_TYPE=Release -DBLIT_WEB_MODULE=ON \
  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH >/dev/null
cmake --build "$WORK/os" --target vgc-os -j"$(nproc)"

rm -rf "$OUT"
mkdir -p "$OUT/games"
cp "$WORK/os/vgc-os/vgc-os.mjs" "$WORK/os/vgc-os/vgc-os.wasm" "$OUT/"

# The games: the web build, and a .blit with only the metadata for the OS to list
entries=()
for game in "${GAMES[@]}"; do
  read -r repo id <<<"$game"
  src="$WORK/$repo"
  git clone --quiet --depth 1 "https://github.com/chili-chip/$repo" "$src"
  emcmake cmake -S "$src" -B "$src/build" -DCMAKE_BUILD_TYPE=Release -D32BLIT_DIR="$WORK/sdk" \
    -DBLIT_WEB_MODULE=ON -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH >/dev/null
  cmake --build "$src/build" -j"$(nproc)"
  # the game template names the output .html; with BLIT_WEB_MODULE it is the ES module
  name="$(basename "$(ls "$src"/build/*.wasm)" .wasm)"
  cp "$src/build/$name.html" "$OUT/games/$id.mjs"
  cp "$src/build/$name.wasm" "$OUT/games/$id.wasm"
  (cd "$src" && 32blit metadata --config metadata.yml --metadata-file "$WORK/$id.meta" --force >/dev/null)
  node "$ROOT/scripts/console-web/stub.mjs" "$WORK/$id.meta" "$OUT/games/$id.blit"
  commit="$(git -C "$src" rev-parse --short HEAD)"
  entries+=("{\"file\": \"$id.blit\", \"module\": \"games/$id\", \"repo\": \"chili-chip/$repo\", \"commit\": \"$commit\"}")
done

sdk_commit="$(git -C "$WORK/sdk" rev-parse --short HEAD)"
(IFS=,; echo "[${entries[*]}]") | node -e 'process.stdout.write(JSON.stringify(JSON.parse(require("fs").readFileSync(0, "utf8")), null, 2) + "\n")' >"$OUT/games.json"
echo "Built the OS from 32blit-sdk $sdk_commit and ${#GAMES[@]} games into $OUT"
