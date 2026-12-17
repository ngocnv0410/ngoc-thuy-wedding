# Rendering BAD offline

Use a full checkout on Linux with Python 3, NumPy, SciPy, Pillow and g++.
These tools and the two archived models stay out of the website bundle.
Run from the repository root.

```sh
root=$PWD
work=$(mktemp -d)
rev=37e779665d145db9631aa41407dfbd79a2a90da3
for actor in groom bride; do
  git show "$rev:public/models/wedding/$actor-rigged.glb" > "$work/$actor.glb"
done
git show "$rev:src/components/dance3d/badInPlaceMotion.json" > "$work/badInPlaceMotion.json"
g++ -std=c++17 -O3 -shared -fPIC scripts/bad/draw.cpp -o "$work/draw.so"
(
  cd "$work" || exit 1
  export OPENBLAS_NUM_THREADS=1
  python3 "$root/scripts/bad/render.py" samples 0 96 192 432
  python3 "$root/scripts/bad/render.py"
)
node scripts/pack-bad-sprites.mjs "$work/frames" "$work/packed"
```

Inspect the sample PNGs for the resting pose, crossed wrists, chest gesture
and raised elbow. Check the loop from frame 657 to 0. Replace the BAD sheets
and manifest with the packed files together, then use the encoder described
in [dance playback](../../docs/2.5d-dance.md).

The renderer assumes the exact joint indices, buffers and texture layout of
these two models. The source video was a solo challenge. Its 30 Hz directions
are filtered before interpolation at 24 fps. The sleeve and hand meshes use
fixed segment lengths and rounded joints. The veil and oversized head require
extra clearance, especially during the cross at 4s and elbow lift at 17–18s.
