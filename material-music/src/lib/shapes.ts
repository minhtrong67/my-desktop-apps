/**
 * Material 3 Expressive shapes as CSS `clip-path: polygon()`.
 * Every shape has the same number of points, so the browser can morph one into another with a plain transition.
 */
const N = 120;

const poly = (r: (a: number) => number) =>
  `polygon(${Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 - Math.PI / 2;
    const k = r(a);
    return `${(50 + 50 * k * Math.cos(a)).toFixed(2)}% ${(50 + 50 * k * Math.sin(a)).toFixed(2)}%`;
  }).join(',')})`;

/** rounded square (superellipse) */
export const SHAPE_SQUIRCLE = poly((a) => {
  const n = 5;
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  return Math.pow(Math.pow(c, n) + Math.pow(s, n), -1 / n);
});

/** scalloped "cookie" */
export const SHAPE_COOKIE = poly((a) => 0.94 + 0.06 * Math.cos(8 * (a + Math.PI / 2)));

/** soft 4-sided "clover"-like pill used for small accents */
export const SHAPE_CIRCLE = poly(() => 1);
