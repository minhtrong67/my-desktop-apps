/**
 * Closed "cookie" (scalloped circle) outline from Material 3 Expressive's shape library, as a smooth cubic SVG path.
 * `r` is the mean radius, `amp` the lobe depth.
 */
export function cookiePath(cx: number, cy: number, r: number, amp: number, lobes: number, perLobe = 6): string {
  const n = lobes * perLobe
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const t = (2 * Math.PI * i) / n, rad = r + amp * Math.cos(lobes * t)
    pts.push([cx + rad * Math.sin(t), cy - rad * Math.cos(t)])
  }
  const f = (v: number) => v.toFixed(1)
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}
