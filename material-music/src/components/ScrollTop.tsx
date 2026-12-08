import { useEffect, useRef, useState } from 'react';
import { tr } from '../lib/i18n';
import { IconButton } from './ui';

/**
 * One floating "back to top" button for the whole app. It follows whichever scrolling box the user
 * scrolled last (library lists, grids, settings, statistics...) and shows up once it is far enough down.
 */
export function ScrollTop({ threshold = 520 }: { threshold?: number }) {
  const [show, setShow] = useState(false);
  const box = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const el = e.target as HTMLElement;
      if (!el || el.nodeType !== 1 || !el.closest('main') || el.scrollHeight <= el.clientHeight + threshold) return;
      box.current = el;
      setShow(el.scrollTop > threshold);
    };
    // scroll events do not bubble, so listen in the capture phase
    document.addEventListener('scroll', on, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', on, true);
  }, [threshold]);
  // a different page replaces the scrolling box: hide the button until the new one is scrolled
  useEffect(() => {
    const t = window.setInterval(() => {
      if (box.current && !box.current.isConnected) { box.current = null; setShow(false); }
    }, 600);
    return () => window.clearInterval(t);
  }, []);
  return (
    <div className={`absolute right-6 bottom-6 z-30 transition-[opacity,transform] duration-500 ease-emphasized ${show ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-75 pointer-events-none'}`}>
      <IconButton icon="arrow_upward" variant="filled" size="lg" title={tr('scrollTop')} onClick={() => box.current?.scrollTo({ top: 0, behavior: 'smooth' })} className="shadow-lg" />
    </div>
  );
}
