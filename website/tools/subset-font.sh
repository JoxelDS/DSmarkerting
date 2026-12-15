#!/usr/bin/env bash
# Rebuilds static/assets/inter.woff2 from the official Inter variable font.
# Only needed if the page starts using characters outside the ranges below.
#
#   npm pack inter-ui && tar -xzf inter-ui-*.tgz        (gives package/variable/InterVariable.woff2)
#   pip install fonttools brotli
#   tools/subset-font.sh package/variable/InterVariable.woff2
set -euo pipefail
SRC="${1:?path to InterVariable.woff2}"
OUT="$(dirname "$0")/../static/assets/inter.woff2"
TMP="$(mktemp -d)"

# Keep weights 400-900 and the optical-size axis (Inter Display forms at large sizes).
fonttools varLib.instancer "$SRC" wght=400:900 -o "$TMP/inter-range.ttf"

# English + Spanish letters, punctuation, and the few symbols the page uses.
pyftsubset "$TMP/inter-range.ttf" \
  --unicodes="U+0020-007E,U+00A0-00FF,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+2032,U+2033,U+2122,U+2190-2193,U+2197,U+2212,U+2713,U+2715" \
  --layout-features="kern,mark,mkmk,ccmp,locl,calt,case,tnum,ss01,cv11" \
  --flavor=woff2 --output-file="$OUT"

rm -rf "$TMP"
ls -l "$OUT"
