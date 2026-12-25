/** Leading + trailing throttle; the trailing call always carries the latest arguments. */
export function throttle<A extends unknown[]>(fn: (...args: A) => void, ms: number) {
  let last = 0;
  let timer: number | undefined;
  let pending: A | undefined;
  const run = () => {
    timer = undefined;
    last = performance.now();
    if (pending) {
      const a = pending;
      pending = undefined;
      fn(...a);
    }
  };
  const throttled = (...args: A) => {
    pending = args;
    const wait = ms - (performance.now() - last);
    if (wait <= 0) {
      if (timer !== undefined) clearTimeout(timer);
      run();
    } else if (timer === undefined) {
      timer = window.setTimeout(run, wait);
    }
  };
  throttled.cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  };
  return throttled;
}
