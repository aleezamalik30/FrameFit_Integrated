const P = {
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  bag: <><path d="M6 8h12l1 12H5L6 8z" /><path d="M9 8V6.5a3 3 0 016 0V8" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 4-6 8-6s8 2 8 6" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  chevronUp: <path d="M6 15l6-6 6 6" />,
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  arrowRight: <path d="M5 12h14M13 6l6 6-6 6" />,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 010 11H11" /></>,
  redo: <><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 000 11H13" /></>,
  reset: <><path d="M3 12a9 9 0 109-9 9 9 0 00-6.7 3L3 8" /><path d="M3 3v5h5" /></>,
  download: <path d="M12 4v11m-5-5l5 5 5-5M5 20h14" />,
  bookmark: <path d="M7 4h10v16l-5-4-5 4z" />,
  access: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="7.6" r="1" /><path d="M7.5 10.5l4.5.8 4.5-.8M12 11.3V15m0 0l-2.4 4M12 15l2.4 4" /></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  shoes: <path d="M3 16.5c0-3 2-4.2 4-5l2.5-5.5 2.3 3.2c2.2 1 5 1.2 7.6 3 1 .7.9 3.3-.4 3.3H4a1 1 0 01-1-1z" />,
  glasses: <><circle cx="6.5" cy="14" r="3.5" /><circle cx="17.5" cy="14" r="3.5" /><path d="M10 14c1.3-1 2.7-1 4 0M3 14l1-5M21 14l-1-5" /></>,
  watches: <><rect x="7" y="7" width="10" height="10" rx="3" /><path d="M9 7l.7-4h4.6L15 7M9 17l.7 4h4.6L15 17M12 10v2.2l1.4 1" /></>,
  jewellery: <><circle cx="12" cy="15" r="5" /><path d="M9.5 5.5L12 3l2.5 2.5L12 9z" /></>,
  'home-decor': <><path d="M8 4h8l3 8H5z" /><path d="M12 12v7M8.5 20h7" /></>,
  instagram: <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.7" cy="7.3" r=".6" /></>,
  x: <path d="M5 4l14 16M19 4L5 20" />,
  youtube: <><rect x="3" y="6" width="18" height="12" rx="4" /><path d="M10.5 9.5v5l4-2.5z" /></>,
  facebook: <path d="M14 8h3V4h-3a4 4 0 00-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8z" />,
  cube: <><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12L4 7.5M12 12v9" /></>,
}

export default function Icon({ name, size = 20, className = '', strokeWidth = 1.7 }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {P[name] || P.cube}
    </svg>
  )
}
