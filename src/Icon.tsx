type Props = {
  name: string;
  className?: string;
  style?: React.CSSProperties;
};

export function Icon({ name, className = "icon", style }: Props) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={style}
      dangerouslySetInnerHTML={{ __html: PATHS[name] ?? PATHS.doc }}
    />
  );
}

const PATHS: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.5-4.5"/>',
  sparkle:
    '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  sliders:
    '<path d="M5 6h14M5 12h14M5 18h14"/><circle cx="9" cy="6" r="2" fill="white"/><circle cx="15" cy="12" r="2" fill="white"/><circle cx="9" cy="18" r="2" fill="white"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-4 4.2-6 7-6s5.8 2 7 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  "chevron-down": '<path d="M6 9l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  folder:
    '<path d="M4 6.5A1.5 1.5 0 015.5 5h4.4a1.5 1.5 0 011.2.6l1 1.4h6.4A1.5 1.5 0 0120 8.5v9A1.5 1.5 0 0118.5 19h-13A1.5 1.5 0 014 17.5v-11z"/>',
  doc: '<path d="M7 3.5h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1v-16a1 1 0 011-1z"/><path d="M14 3.5V8h4"/><path d="M8.5 12.5h7M8.5 15.5h7M8.5 18h4"/>',
  play: '<circle cx="12" cy="12" r="9" fill="rgba(0,0,0,0.4)" stroke="none"/><path d="M10 8.5l6 3.5-6 3.5v-7z" fill="white" stroke="none"/>',
  home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  users:
    '<circle cx="9" cy="9" r="3"/><path d="M3 19c.8-3.2 3-5 6-5s5.2 1.8 6 5"/><circle cx="17.5" cy="9.5" r="2.4"/><path d="M15.5 14.2c2.3.3 4 1.9 4.6 4.8"/>',
  star: '<path d="M12 4l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 16.6 6.9 19.2l1.2-5.6-4.2-3.8 5.6-.6z"/>',
  trash:
    '<path d="M5 7h14M9 7V5.5A1.5 1.5 0 0110.5 4h3A1.5 1.5 0 0115 5.5V7M7 7l1 12.5A1.5 1.5 0 009.5 21h5a1.5 1.5 0 001.5-1.5L17 7"/>',
  share:
    '<circle cx="18" cy="6" r="2.3"/><circle cx="6" cy="12" r="2.3"/><circle cx="18" cy="18" r="2.3"/><path d="M8.1 10.8l7.8-3.6M8.1 13.2l7.8 3.6"/>',
  download: '<path d="M12 4v11"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
  pencil:
    '<path d="M4 20l.9-3.6L16 5.3a1.8 1.8 0 012.6 0l.1.1a1.8 1.8 0 010 2.6L7.6 19.1z"/>',
  move: '<path d="M4 6.5A1.5 1.5 0 015.5 5h4.4a1.5 1.5 0 011.2.6l1 1.4h6.4A1.5 1.5 0 0120 8.5v9A1.5 1.5 0 0118.5 19h-13A1.5 1.5 0 014 17.5v-11z"/><path d="M9 13.5l2.5-2.5 2.5 2.5"/><path d="M11.5 11v5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  zip: '<path d="M7 3.5h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1v-16a1 1 0 011-1z"/><path d="M11 3.5v15"/>',
  more: '<circle cx="12" cy="5.5" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.4" fill="currentColor" stroke="none"/>',
};
