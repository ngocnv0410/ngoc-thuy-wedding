#include <algorithm>
#include <cmath>
using namespace std;
extern "C" void skin(int N, float *p, int *j, float *w, float *m, float *v) {
  for (int i = 0; i < N; i++, p += 3, v += 3)
    for (int k = 0; k < 4; k++, w++, j++)
      if (*w > 0) {
        float *a = m + 16 * *j;
        for (int c = 0; c < 3; c++, a += 4)
          v[c] += *w * (a[0] * p[0] + a[1] * p[1] + a[2] * p[2] + a[3]);
      }
}
extern "C" void draw(int W, int H, unsigned char *im, float *z, int N, int *t,
                     float *p, float *uv, int S, unsigned char *tex) {
  for (int i = 0; i < N; i++, t += 3) {
    auto a = p + 3 * t[0], b = p + 3 * t[1], c = p + 3 * t[2];
    int l = max(0, int(ceil(min({a[0], b[0], c[0]})))),
        r = min(W - 1, int(floor(max({a[0], b[0], c[0]}))));
    if (l > r)
      continue;
    int top = max(0, int(ceil(min({a[1], b[1], c[1]})))),
        bot = min(H - 1, int(floor(max({a[1], b[1], c[1]}))));
    if (top > bot)
      continue;
    float u = b[0] - a[0], v = b[1] - a[1], s = c[0] - a[0], h = c[1] - a[1],
          det = u * h - v * s;
    if (abs(det) < 1e-7)
      continue;
    for (int y = top; y <= bot; y++)
      for (int x = l; x <= r; x++) {
        float B = ((x - a[0]) * h - (y - a[1]) * s) / det,
              C = ((y - a[1]) * u - (x - a[0]) * v) / det, A = 1 - B - C;
        if (min({A, B, C}) < -.00001)
          continue;
        int k = y * W + x;
        float d = A * a[2] + B * b[2] + C * c[2];
        if (d < z[k])
          continue;
        z[k] = d;
        auto interp = [&](int j, int n) {
          return A * uv[t[0] * n + j] + B * uv[t[1] * n + j] +
                 C * uv[t[2] * n + j];
        };
        if (S) {
          // Bilinear sampling avoids shimmering on hair and cloth in motion.
          float tx = clamp(interp(0, 2) * S - .5f, 0.f, float(S - 1)),
                ty = clamp(interp(1, 2) * S - .5f, 0.f, float(S - 1));
          int u0 = int(tx), v0 = int(ty);
          auto T = tex + 3 * (u0 + S * v0);
          int dx = u0 + 1 < S ? 3 : 0, dy = v0 + 1 < S ? 3 * S : 0;
          tx -= u0;
          ty -= v0;
          for (int j = 0; j < 3; j++) {
            float upper = T[j] * (1 - tx) + T[j + dx] * tx;
            float lower = T[j + dy] * (1 - tx) + T[j + dy + dx] * tx;
            im[4 * k + j] = min(255.f, (upper * (1 - ty) + lower * ty) * 1.05f);
          }
        } else
          for (int j = 0; j < 3; j++)
            im[4 * k + j] = clamp(interp(j, 3), 0.f, 255.f);
        im[4 * k + 3] = 255;
      }
  }
}
