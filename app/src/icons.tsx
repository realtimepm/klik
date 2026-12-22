const P: Record<string, React.ReactNode> = {
  highlight: (
    <>
      <path d="M14.5 4.5l5 5L11 18H6v-5z" />
      <path d="M4 21h16" strokeWidth="3" stroke="#ffcc00" />
    </>
  ),
  arrow: (
    <>
      <circle cx="6.5" cy="17.5" r="3.5" />
      <path d="M9.5 14.5L19 5M12.5 5H19v6.5" />
    </>
  ),
  // Arrow without a number (1.3).
  plainArrow: <path d="M5 19L19 5M12.5 5H19v6.5" />,
  callout: (
    <>
      <rect x="2.5" y="3.5" width="13" height="9" rx="2" />
      <path d="M5.5 7h7M5.5 9.5h4.5M14 14.5l6 5M16.5 20h3.5v-3.5" />
    </>
  ),
  // Text box (1.1): a T in a box, as in Henning's toolbar design.
  text: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M8.5 8.5h7M12 8.5v8" />
    </>
  ),
  pen: <path d="M4 18c3-1 4-6 7-6s2 5 5 5 3-5 4-7" />,
  // The gallery (1.2): four small pictures.
  gallery: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  // More room around the screenshot (1.3.1): a sheet that grows at its corners.
  board: (
    <>
      <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
      <path d="M3.5 8V3.5H8M16 3.5h4.5V8M20.5 16v4.5H16M8 20.5H3.5V16" />
    </>
  ),
  pin: (
    <>
      <path d="M9 4h6l-1 6 3 3H7l3-3z" />
      <path d="M12 16v4" />
    </>
  ),
  line: <path d="M5 19L19 5" />,
  undo: (
    <>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10a6 6 0 010 12h-3" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  studio: (
    <>
      <rect x="7" y="3.5" width="13" height="16" rx="2" />
      <path d="M4 7v12.5a2 2 0 002 2h9" />
    </>
  ),
};

export function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {P[name]}
    </svg>
  );
}
