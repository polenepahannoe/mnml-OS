#!/bin/sh
# Explicit allowlist: no checkout metadata, samples, tests or research files.
set -eu
dest=$1
mkdir "$dest"
for asset in index.html lab.css controls.mjs engine.mjs grid.mjs keyboard.mjs \
    lab.mjs panels.mjs pattern.mjs performance.mjs processor.mjs sounds.mjs voices.mjs
do
  source_file="mnml/lab/$asset"
  test -f "$source_file"
  test ! -L "$source_file"
  cp "$source_file" "$dest/$asset"
done
