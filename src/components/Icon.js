const EXTRA = {
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
  home: 'M3 11l9-7 9 7 M5 10v10h14V10',
  bag: 'M4 9h16l-1 11H5z M9 9V6a3 3 0 0 1 6 0v3',
  work: 'M3 8h18v12H3z M9 8V5h6v3 M3 13h18',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  wire: 'M4 20V8 M20 20V8 M2 8h20 M8 8l4-5 4 5 M7 12h10',
  star: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z M12 8l1.3 2.7 3 .4-2.2 2 .6 3L12 14.6 9.3 16l.6-3-2.2-2 3-.4z',
  mute: 'M11 5L6 9H2v6h4l5 4z M22 9l-6 6 M16 9l6 6',
  sound: 'M11 5L6 9H2v6h4l5 4z M15.5 8.5a5 5 0 0 1 0 7 M19 5a10 10 0 0 1 0 14',
  food: 'M15 3a6 6 0 0 1 0 12c-1.4 0-2.7-.5-3.7-1.3l-2.6 2.6a2.2 2.2 0 1 1-2.6 2.6 2.2 2.2 0 1 1-1.2-3.7 2.2 2.2 0 0 1 2.4.7l2.6-2.6A6 6 0 0 1 15 3z',
  drop: 'M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z',
  close: 'M6 6l12 12 M18 6L6 18',
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M20 20l-4-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z',
};

export default function Icon({ name, size = 20, color = 'currentColor', stroke = 1.6, label }) {
  const d = EXTRA[name] ?? EXTRA.bag;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined}
      aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <path d={d} />
    </svg>
  );
}
