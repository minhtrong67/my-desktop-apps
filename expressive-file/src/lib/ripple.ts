/* Material ripple: on press, an expanding circle starts at the pointer inside every element with the `ripple` class
   (the CSS draws it with a radial gradient whose radius is animated). One delegated listener covers the whole app. */
export function installRipple() {
  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('.ripple');
    if (!el || (el as HTMLButtonElement).disabled) return;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const far = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
    el.style.setProperty('--rx', x + 'px'); el.style.setProperty('--ry', y + 'px'); el.style.setProperty('--rmax', Math.ceil(far) + 'px');
    el.classList.remove('rip'); void el.offsetWidth; el.classList.add('rip');
    const done = () => el.classList.remove('rip');
    el.addEventListener('animationend', done, { once: true });
  }, true);
}
