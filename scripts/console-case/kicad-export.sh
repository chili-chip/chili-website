#!/usr/bin/env bash
# Export the console board from KiCad as a GLB, for board.mjs:
#
#   scripts/console-case/kicad-export.sh path/to/chilichip-console-hardware out.glb
#
# Runs kicad-cli from the kicad/kicad Docker image. Downloads the 3D models the board uses from
# KiCad's library into ~/.cache/kicad-3d. Four footprints have no model there; they get a model of
# the same size and shape (STANDINS). One model is only on the library's master branch so far.
set -euo pipefail

HW=$(realpath "${1:?hardware repo}")
OUT=$(realpath -m "${2:?output .glb}")
KICAD=10.0.7
MODELS=${KICAD_3D_CACHE:-$HOME/.cache/kicad-3d}
LIB="https://gitlab.com/kicad/libraries/kicad-packages3D/-/raw/$KICAD"
declare -A STANDINS=(
  [Package_DFN_QFN.3dshapes/QFN-60-1EP_7x7mm_P0.4mm_EP3.4x3.4mm.step]=Package_DFN_QFN.3dshapes/QFN-56-1EP_7x7mm_P0.4mm_EP3.2x3.2mm.step
  [Package_DFN_QFN.3dshapes/TQFN-16-1EP_3x3mm_P0.5mm_EP1.23x1.23mm.step]=Package_DFN_QFN.3dshapes/TQFN-16-1EP_3x3mm_P0.5mm_EP1.6x1.6mm.step
  [Connector_USB.3dshapes/USB_C_Receptacle_HRO_TYPE-C-31-M-12.step]=Connector_USB.3dshapes/USB_C_Receptacle_GCT_USB4105-xx-A_16P_TopMnt_Horizontal.step
  [Button_Switch_SMD.3dshapes/SW_Push_1P1T_XKB_TS-1187A.step]=Button_Switch_SMD.3dshapes/SW_SPST_PTS810.step
)

grep -o '(model "${KICAD10_3DMODEL_DIR}/[^"]*"' "$HW/chilichip-console.kicad_pcb" | sed 's|.*_DIR}/||; s|"$||' | sort -u |
  while read -r model; do
    [ -s "$MODELS/$model" ] && continue
    mkdir -p "$MODELS/$(dirname "$model")"
    from=${STANDINS[$model]:-$model}
    curl -sfL -o "$MODELS/$model" "$LIB/$from" || curl -sfL -o "$MODELS/$model" "${LIB%/*}/master/$from" ||
      echo "no 3D model for $model"
  done

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
cp -r "$HW"/. "$WORK"
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e KICAD10_3DMODEL_DIR=/models \
  -v "$WORK:/board" -v "$MODELS:/models:ro" -w /board "kicad/kicad:$KICAD" \
  kicad-cli pcb export glb --force --subst-models --include-tracks --include-pads \
  --include-soldermask --include-silkscreen -o /board/board.glb chilichip-console.kicad_pcb
cp "$WORK/board.glb" "$OUT"
echo "$OUT"
