#!/usr/bin/env bash
# Montage du teaser Vaso Shop : 30 s, 1920 x 1080, 30 i/s.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
T="$HERE/work"
C=$T/cards
CAP=$T/cap
OUT=${1:-$T/vaso-shop-teaser.mp4}
MUSIC="$HERE/assets/klm-calma-extrait.mp3"

# Séquence 3D continue : A0..A3 (génération) puis B0..B6 (coloris).
rm -rf "$T/vase" && mkdir -p "$T/vase"
n=0
for d in A0 A1 A2 A3 B0 B1 B2 B3 B4 B5 B6; do
  for f in "$CAP/$d"/f*.png; do
    ln -s "$f" "$T/vase/v$(printf %04d $n).png"
    n=$((n + 1))
  done
done
VASE_END=$(python3 -c "print(round(5.5 + $n / 30, 3))")
echo "images 3D : $n, fin à ${VASE_END} s"

# Texte : fondu + léger glissement vers le haut.
txt() { # entrée début fin
  echo "[$1]format=rgba,fade=t=in:st=$2:d=0.6:alpha=1,fade=t=out:st=$(python3 -c "print($3-0.5)"):d=0.5:alpha=1[$1f]"
}

ffmpeg -hide_banner -y \
  -loop 1 -framerate 30 -t 30 -i "$C/bg.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/photo0.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/photo1.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/photo2.png" \
  -framerate 30 -i "$T/vase/v%04d.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t1.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t2.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t3.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t4.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t5.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/t6.png" \
  -loop 1 -framerate 30 -t 6.2 -i "$CAP/size.png" \
  -loop 1 -framerate 30 -t 30 -i "$C/end.png" \
  -ss 12 -t 30 -i "$MUSIC" \
  -filter_complex "
    [0]format=rgba[bg];
    [1]format=rgba,fade=t=out:st=1.9:d=0.6:alpha=1[p0];
    [2]format=rgba,fade=t=in:st=1.9:d=0.6:alpha=1,fade=t=out:st=3.7:d=0.6:alpha=1[p1];
    [3]format=rgba,fade=t=in:st=3.7:d=0.6:alpha=1,fade=t=out:st=5.2:d=0.5:alpha=1[p2];
    [4]scale=886:886:flags=lanczos,setpts=PTS-STARTPTS+5.5/TB,format=rgba,fade=t=in:st=5.5:d=0.4:alpha=1[vase];
    $(txt 5 0.4 5.3);
    $(txt 6 5.9 8.9);
    $(txt 7 9.0 11.9);
    $(txt 8 12.15 15.6);
    $(txt 9 15.7 19.1);
    $(txt 10 19.7 24.3);
    [11]scale=7680:-1:flags=lanczos,zoompan=z='1+0.0003*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,
      setpts=PTS-STARTPTS+19.2/TB,format=rgba,fade=t=in:st=19.2:d=0.5:alpha=1[size];
    [12]format=rgba,fade=t=in:st=24.4:d=0.7:alpha=1[end];
    [bg][p0]overlay=enable='lt(t,2.6)'[a1];
    [a1][p1]overlay=enable='between(t,1.8,4.4)'[a2];
    [a2][p2]overlay=enable='between(t,3.6,5.8)'[a3];
    [a3][vase]overlay=x=997:y=112:eof_action=pass[a4];
    [a4][5f]overlay=y='30*max(0,1-(t-0.4)/0.7)':enable='lt(t,5.4)'[a5];
    [a5][6f]overlay=y='30*max(0,1-(t-5.9)/0.7)':enable='between(t,5.8,9)'[a6];
    [a6][7f]overlay=y='30*max(0,1-(t-9.0)/0.7)':enable='between(t,8.9,12)'[a7];
    [a7][8f]overlay=y='30*max(0,1-(t-12.15)/0.7)':enable='between(t,12,15.7)'[a8];
    [a8][9f]overlay=y='30*max(0,1-(t-15.7)/0.7)':enable='between(t,15.6,19.2)'[a9];
    [a9][size]overlay=enable='between(t,19.2,25.2)'[a10];
    [a10][10f]overlay=y='30*max(0,1-(t-19.7)/0.7)':enable='between(t,19.6,24.4)'[a11];
    [a11][end]overlay=enable='gte(t,24.4)',
      fade=t=in:st=0:d=0.5,fade=t=out:st=29.2:d=0.8,format=yuv420p[v];
    [13]afade=t=in:st=0:d=0.8,afade=t=out:st=27.5:d=2.5[a]" \
  -map "[v]" -map "[a]" -t 30 -r 30 \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -movflags +faststart \
  -c:a aac -b:a 192k \
  "$OUT"
echo "OK $OUT"
