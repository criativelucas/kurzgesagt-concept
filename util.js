export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
export const ramp = (v, a, b) => smooth((v - a) / (b - a));
export const mix = (a, b, t) => a + (b - a) * t;
// Piecewise curve through [[x, y], ...]. `ease` shapes each segment.
export const keys = (K, v, ease = clamp) => {
  if (v <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (v <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return mix(x, y, ease((v - a) / (b - a))); }
  return K[K.length - 1][1];
};
export const seeded = n => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
