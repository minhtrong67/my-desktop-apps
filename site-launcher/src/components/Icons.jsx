// Logo app (cùng thiết kế với icon .ico): bản đầy đủ cho kích thước lớn, bản đơn giản cho 16-32 px
export const Logo = ({ size = 40, small = false }) =>
  small ? (
    <svg viewBox="0 0 1024 1024" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="sls-plate" x1=".1" y1="0" x2=".9" y2="1">
          <stop offset="0" stopColor="#4FB4FF" />
          <stop offset="1" stopColor="#0A5ABF" />
        </linearGradient>
        <linearGradient id="sls-badge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0F4C9E" />
          <stop offset="1" stopColor="#062F6B" />
        </linearGradient>
      </defs>
      <rect x="32" y="32" width="960" height="960" rx="230" fill="url(#sls-plate)" />
      <rect x="140" y="200" width="660" height="560" rx="90" fill="#fff" />
      <path d="M140 290a90 90 0 0 1 90-90h480a90 90 0 0 1 90 90v110H140z" fill="#BFD9F6" />
      <rect x="210" y="480" width="520" height="70" rx="35" fill="#CFE2F8" />
      <rect x="210" y="590" width="320" height="70" rx="35" fill="#CFE2F8" />
      <circle cx="722" cy="716" r="236" fill="url(#sls-badge)" stroke="#fff" strokeWidth="40" />
      <path d="M642 796 790 648M676 640H798V762" fill="none" stroke="#fff" strokeWidth="84" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 1024 1024" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="slf-plate" x1=".1" y1="0" x2=".9" y2="1">
          <stop offset="0" stopColor="#4FB4FF" />
          <stop offset=".55" stopColor="#1A82E6" />
          <stop offset="1" stopColor="#0A57BD" />
        </linearGradient>
        <linearGradient id="slf-rim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".35" stopColor="#fff" stopOpacity=".08" />
          <stop offset="1" stopColor="#000" stopOpacity=".18" />
        </linearGradient>
        <linearGradient id="slf-win" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#EAF3FC" />
        </linearGradient>
        <linearGradient id="slf-bar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9EAFB" />
          <stop offset="1" stopColor="#C7DEF6" />
        </linearGradient>
        <linearGradient id="slf-badge" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0F4C9E" />
          <stop offset="1" stopColor="#062F6B" />
        </linearGradient>
      </defs>
      <rect x="64" y="56" width="896" height="896" rx="210" fill="url(#slf-plate)" />
      <rect x="65.5" y="57.5" width="893" height="893" rx="208.5" fill="none" stroke="url(#slf-rim)" strokeWidth="3" />
      <rect x="196" y="244" width="632" height="500" rx="68" fill="url(#slf-win)" />
      <path d="M196 312a68 68 0 0 1 68-68h496a68 68 0 0 1 68 68v78H196z" fill="url(#slf-bar)" />
      <circle cx="268" cy="317" r="21" fill="#1A6FD0" />
      <circle cx="338" cy="317" r="21" fill="#5FA6EC" />
      <circle cx="408" cy="317" r="21" fill="#9CC8F4" />
      <rect x="244" y="438" width="176" height="118" rx="24" fill="#DDEBFA" />
      <rect x="436" y="438" width="176" height="118" rx="24" fill="#DDEBFA" />
      <rect x="628" y="438" width="152" height="118" rx="24" fill="#DDEBFA" />
      <rect x="244" y="596" width="400" height="40" rx="20" fill="#DDEBFA" />
      <circle cx="742" cy="722" r="158" fill="url(#slf-badge)" stroke="#fff" strokeWidth="22" />
      <path d="M684 780 800 664M718 664H800V746" fill="none" stroke="#fff" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" };
const Svg = ({ size = 20, children, ...rest }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} {...stroke} aria-hidden="true" {...rest}>
    {children}
  </svg>
);

export const Sliders = ({ size = 20 }) => (
  <Svg size={size}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </Svg>
);
export const Chevron = ({ size = 16 }) => (
  <Svg size={size}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
export const WindowIcon = ({ size = 16 }) => (
  <Svg size={size}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <path d="M3 9.5h18" />
  </Svg>
);
export const Globe = ({ size = 20 }) => (
  <Svg size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3Z" />
  </Svg>
);
export const Cross = ({ size = 16 }) => (
  <Svg size={size} strokeWidth={1.6}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const Search = ({ size = 16 }) => (
  <Svg size={size}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Svg>
);
export const Refresh = () => (
  <Svg>
    <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v5h-5" />
  </Svg>
);
export const Check = ({ className, size = 14 }) => (
  <Svg size={size} className={className} strokeWidth={2.4}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
export const Plus = ({ size = 16 }) => (
  <Svg size={size}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const Info = ({ size = 18 }) => (
  <Svg size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.6v.1" strokeWidth="2" />
  </Svg>
);
export const CheckCircle = ({ size = 20 }) => (
  <Svg size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 3 3 5-6" />
  </Svg>
);
export const ErrorCircle = ({ size = 20 }) => (
  <Svg size={size}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.4v.1" strokeWidth="2" />
  </Svg>
);

// Nút điều khiển cửa sổ (10 x 10, nét 1 px như Windows 11)
const cap = { width: 10, height: 10, viewBox: "0 0 10 10", fill: "none", stroke: "currentColor", strokeWidth: 1, "aria-hidden": "true" };
export const CapMin = () => (
  <svg {...cap}>
    <path d="M0 5.5h10" />
  </svg>
);
export const CapMax = () => (
  <svg {...cap}>
    <rect x=".5" y=".5" width="9" height="9" rx="1.5" />
  </svg>
);
export const CapRestore = () => (
  <svg {...cap}>
    <rect x=".5" y="2.5" width="7" height="7" rx="1.5" />
    <path d="M2.5 2.5v-1a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-1" />
  </svg>
);
export const CapClose = () => (
  <svg {...cap}>
    <path d="m.5.5 9 9m0-9-9 9" />
  </svg>
);
