// Icônes pleines, comme tamponnées à l'encre. `line` = icône au trait.
const SOLID = {
  lock: 'M5 10.500h1.700V7.300a5.300 5.300 0 0 1 10.600 0v3.200H19V21.500H5zM9 10.500h6V7.300a3 3 0 0 0-6 0zM11 14v4h2v-4z',
  home: 'M12 2.500 1.500 11.300l1.500 1.900 1-.8V21.500h6V15h4v6.500h6v-9.100l1 .8 1.500-1.900L18.500 7.900V4h-3v1.500z',
  bag: 'M8 7V5.500A2.500 2.500 0 0 1 10.500 3h3A2.500 2.500 0 0 1 16 5.500V7h3.500l1.200 5.200c-2.100 1.500-4.700 2.400-7.200 2.700V13h-3v1.900c-2.500-.3-5.100-1.200-7.200-2.700L4.500 7zM10 7h4V5.600c0-.3-.3-.6-.6-.6h-2.800c-.3 0-.6.3-.6.600zM3 14.300c2.300 1.300 4.900 2.100 7.500 2.400V18h3v-1.300c2.600-.3 5.200-1.100 7.500-2.400L20 21.500H4z',
  work: 'M13.300 5.200 16.800 2l5.200 5.200-3.200 3.500-1.700-1.700-3.400 3.600 6.500 7.200-2.200 2.200-6-7.200L6 22l-2.200-2.200 6.500-7.200L6.900 9l-1.700 1.700L2 7.200 7.200 2l3.500 3.200L9 6.900l3 3.600 3-3.600z',
  bolt: 'M1.500 6.500h13.800L16.500 5h2l.5 1.500h3.500v4h-7.300c-.3 2-1.500 3-3.400 3H9.700L8 20.500H2.600l2.200-8c-2-.6-3.300-1.500-3.300-3.500zM10.500 10.500l-.4 1.400h1.500c.9 0 1.400-.4 1.600-1.400z',
  wire: 'M11 2h2v3h5V3h1.800v2H21v2.200h-8v3.300h3.500V9h1.800v1.500h1.200v2.200H13V22h-2v-9.300H4.500v-2.200h1.200V9h1.800v1.500H11V7.200H3V5h1.200V3H6v2h5z',
  bank: 'M12 2 1.500 7.500V10h21V7.500zM12 4.800a1.500 1.500 0 1 1 0 3 1.500 1.500 0 0 1 0-3zM4 11.500h3V18H4zM10.500 11.500h3V18h-3zM17 11.500h3V18h-3zM2 19.500h20V22H2z',
  state: 'M11.200 1.500h1.600v2.700a5.800 5.800 0 0 1 5 5.300H6.200a5.800 5.800 0 0 1 5-5.300zM4 10.800h16v2.200H4zM5 14.300h2.600V19H5zM10.700 14.300h2.600V19h-2.600zM16.400 14.300H19V19h-2.600zM2 20h20v2.500H2z',
  map: 'M2 5.500 8.300 3v15.500L2 21zM9.700 3l4.600 2.500V21l-4.600-2.500zM15.700 5.500 22 3v15.500L15.700 21z',
  book: 'M2 4c3.500-.9 6.500-.6 9.200 1v15.500C8.500 19 5.500 18.700 2 19.500zM12.800 5c2.700-1.600 5.700-1.900 9.200-1v15.500c-3.500-.8-6.500-.5-9.200 1z',
  star: 'M12.0 3.3L14.9 8.6L20.8 9.7L16.8 14.1L17.5 20.1L12.0 17.6L6.5 20.1L7.2 14.1L3.2 9.7L9.1 8.6zM10.3 3.3a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM19.1 9.7a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM15.8 20.1a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM4.8 20.1a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0zM1.5 9.7a1.7 1.7 0 1 1 3.4 0a1.7 1.7 0 1 1-3.4 0z',
  food: 'M15 3a6 6 0 0 1 0 12c-1.400 0-2.700-.5-3.700-1.300l-2.600 2.600a2.200 2.200 0 1 1-2.600 2.600 2.200 2.200 0 1 1-1.200-3.700 2.200 2.200 0 0 1 2.400.7l2.600-2.600A6 6 0 0 1 15 3z',
  drop: 'M12 2.500c3.200 4.200 6.500 8 6.500 11.700a6.500 6.500 0 0 1-13 0c0-3.700 3.300-7.500 6.500-11.700z',
};
const LINE = {
  mute: 'M11 5L6 9H2v6h4l5 4z M22 9l-6 6 M16 9l6 6',
  sound: 'M11 5L6 9H2v6h4l5 4z M15.5 8.5a5 5 0 0 1 0 7 M19 5a10 10 0 0 1 0 14',
  close: 'M5.500 5.500l13 13 M18.500 5.500l-13 13',
  search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14z M20 20l-4-4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z',
  exit: 'M10 3H4v18h6 M9 12h12 M16 7l5 5-5 5',
};

export default function Icon({ name, size = 20, color = 'currentColor', stroke = 2.4, label }) {
  const line = LINE[name];
  const a11y = { role: label ? 'img' : undefined, 'aria-label': label, 'aria-hidden': label ? undefined : 'true' };
  if (line) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="square" {...a11y}>
        <path d={line} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} {...a11y}>
      <path fillRule={name === 'star' ? 'nonzero' : 'evenodd'} d={SOLID[name] ?? SOLID.bag} />
    </svg>
  );
}

/** Cadenas toujours présent : la classe « ouvert » l'ouvre et le fait tomber (voir .verrou). */
export function Lock({ open, size = 26, index = 0 }) {
  return (
    <span className={`verrou${open ? ' ouvert' : ''}`} style={{ '--i': index }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" overflow="visible">
        <path className="anse" d="M7.800 11.500V7.300a4.200 4.200 0 0 1 8.400 0v4.200" fill="none" stroke="currentColor" strokeWidth="2.300" />
        <path fillRule="evenodd" d="M5 10.500h14v11H5zM11 14v4h2v-4z" />
      </svg>
    </span>
  );
}
