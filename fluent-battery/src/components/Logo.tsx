export function Logo(props: { size?: number }) {
  return (
    <svg width={props.size ?? 28} height={props.size ?? 28} viewBox="0 0 256 256" aria-hidden="true">
      <defs>
        <linearGradient id="lp" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4cc2ff" /><stop offset="1" stop-color="#0a56d6" /></linearGradient>
        <linearGradient id="lh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".55" stop-color="#fff" stop-opacity="0" /></linearGradient>
        <linearGradient id="lf" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7cf0b0" /><stop offset="1" stop-color="#1fb877" /></linearGradient>
      </defs>
      <rect x="8" y="8" width="240" height="240" rx="58" fill="url(#lp)" /><rect x="8" y="8" width="240" height="240" rx="58" fill="url(#lh)" />
      <rect x="36" y="82" width="164" height="92" rx="24" fill="#fff" /><rect x="204" y="112" width="18" height="32" rx="8" fill="#fff" />
      <rect x="48" y="94" width="120" height="68" rx="14" fill="url(#lf)" />
      <path d="M126 98 L94 134 H116 L108 160 L142 122 H120 Z" fill="#fff" stroke="#0b6b44" stroke-opacity=".25" stroke-width="2" stroke-linejoin="round" />
    </svg>
  );
}
