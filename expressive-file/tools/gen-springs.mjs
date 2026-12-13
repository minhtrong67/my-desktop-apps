// Material 3 Expressive motion: spring physics sampled into CSS linear() easings.
//   node tools/gen-springs.mjs   -> prints the CSS custom properties pasted into src/index.css
// Expressive motion tokens (stiffness, damping ratio): spatial fast 800/.6, default 380/.8, slow 200/.8; effects fast 3800/1, default 1600/1, slow 800/1.
const TOKENS = { 'spatial-fast': [800, 0.6], 'spatial': [380, 0.8], 'spatial-slow': [200, 0.8], 'effects-fast': [3800, 1], 'effects': [1600, 1], 'effects-slow': [800, 1] };
const pos = (k, z, t) => { // unit step response of a mass-spring-damper (mass 1)
  const w0 = Math.sqrt(k);
  if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
};
const out = [];
for (const [name, [k, z]] of Object.entries(TOKENS)) {
  let T = 0.05; while (T < 3 && Math.abs(1 - pos(k, z, T)) > 0.0015) T += 0.005;
  for (let t = T; t < T + 0.3; t += 0.005) if (Math.abs(1 - pos(k, z, t)) > 0.0015) T = t + 0.005;
  const n = Math.max(14, Math.round(T * 60));
  const pts = []; for (let i = 0; i <= n; i++) pts.push(+pos(k, z, (T * i) / n).toFixed(4));
  pts[n] = 1;
  out.push(`  --spring-${name}: linear(${pts.join(', ')});\n  --dur-${name}: ${Math.round(T * 1000)}ms;`);
}
console.log(out.join('\n'));
