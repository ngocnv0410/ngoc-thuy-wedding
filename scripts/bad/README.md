# Rendering BAD offline

Use a full checkout on Linux with Python 3, NumPy, SciPy, Pillow, g++, Node.js and FFmpeg with libx264.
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
  python3 "$root/scripts/bad/render.py" samples 0 240 474 480 860 1080 1238 1643
  python3 "$root/scripts/bad/render.py"
)
node scripts/pack-bad-sprites.mjs "$work/frames" "$work/packed"
```

Inspect the sample PNGs for the resting pose, crossed wrists, chest pull,
raised elbow and profile turns. Check the left side of the veil at frame 860
and the loop from frame 1643 to 0. The packed
directory contains the complete replacement for public/dance/ateez-bad,
including the poster and silent video. Remove stale WebP sheets.

The renderer assumes the exact joint indices, buffers and texture layout of
these two models. The source video was a solo challenge. Its 30 Hz directions
are filtered again after applying the joint limits. Periodic cubic curves
sample the rig at 60 fps. The WebP fallback takes every other pose at 30 fps.
The veil has its own material on both sides, with folds defined in rest space.
The sleeve and hand meshes use fixed segment lengths and rounded joints.
The veil and oversized head require
extra clearance, especially during the cross at 4s and elbow lift at 17–18s.
