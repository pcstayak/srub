#!/usr/bin/env bash
# Re-export the original generated art as web-ready sprites using ImageMagick 7.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/assets
magick art-source/forest.png -resize 1200x1200 -quality 85 public/assets/forest.webp
magick art-source/board-concept.png -resize 720x720 -quality 85 public/assets/board-preview.webp
atlas=art-source/sprite-atlas.png
names=(tier-1 tier-2 unused house domovoy leshy ward windfall gate)
read -r w h < <(magick identify -format '%w %h\n' "$atlas")
[[ "$w" == "$h" && $((w%3)) == 0 ]] || { echo "Expected square 3×3 sprite atlas"; exit 1; }
n=$((w/3))
for i in "${!names[@]}"; do
  [[ "${names[$i]}" == unused ]] && continue
  x=$(( (i%3)*n )); y=$(( (i/3)*n )); crop="${n}x${n}+$x+$y"
  bbox=$(magick "$atlas" -crop "$crop" +repage -alpha extract -threshold 12% -format '%@' info:)
  magick "$atlas" -crop "$crop" +repage -crop "$bbox" +repage -background none -bordercolor none -border 3 -resize '360x360>' -quality 86 "public/assets/${names[$i]}.webp"
done

# The fourth state is separate art; trim its transparent margin and optimize.
ruin=art-source/ruin.png
bbox=$(magick "$ruin" -alpha extract -threshold 12% -format '%@' info:)
magick "$ruin" -crop "$bbox" +repage -background none -bordercolor none -border 3 -resize '360x360>' -quality 86 public/assets/ruin.webp

# The hammer occupies the right column of a separate atlas.
atlas=art-source/last-action-atlas.png
read -r w h < <(magick identify -format '%w %h\n' "$atlas")
names=(unused unused last-build)
for i in "${!names[@]}"; do
  [[ "${names[$i]}" == unused ]] && continue
  x=$((i*w/3)); end=$(((i+1)*w/3)); crop="$((end-x))x${h}+$x+0"
  bbox=$(magick "$atlas" -crop "$crop" +repage -alpha extract -threshold 12% -format '%@' info:)
  magick "$atlas" -crop "$crop" +repage -crop "$bbox" +repage -background none -bordercolor none -border 3 -resize '160x160>' -quality 86 "public/assets/${names[$i]}.webp"
done
