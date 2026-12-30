const PATHS = {
  back: 'M15 5l-7 7 7 7',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c0-4 2.800-6 6.500-6s6.500 2 6.500 6M15.500 4.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2.300.8 3.500 2.700 3.500 5.500',
  rotate: 'M8 3h5v10H8zM3 9v7a4 4 0 0 0 4 4h2m0 0-2-2m2 2-2 2M13 16h8v-5h-5',
  robot: 'M5 9h14v10H5zM12 9V5m0 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2M9 13v1.500m6-1.500v1.500M10 19h4M2.500 13v3m19-3v3',
  share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6',
  leave: 'M10 5H5v14h5m4-10 4 3-4 3m4-3H9',
  help: 'M9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.7.4-1.100.9-1.100 1.800m0 3v.1M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18',
  close: 'M6 6l12 12M18 6 6 18',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M5 19h14',
  chat: 'M4 5h16v11H11l-5 4v-4H4z',
  send: 'M4 12 20 5l-5 15-3.500-6.500zM11.500 13.500 20 5',
  headphones: 'M4 15v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  headphonesOff: 'M4 4l16 16M4 15v-2c0-1.700.5-3.300 1.500-4.600M8.500 5.800A8 8 0 0 1 20 13v2M4 14h3v6H4zM17 14h3v3',
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M6 11a6 6 0 0 0 12 0M12 17v4m-3 0h6',
  micOff: 'M4 4l16 16M9 9v2a3 3 0 0 0 4.500 2.600M15 10V6a3 3 0 0 0-5.700-1.300M6 11a6 6 0 0 0 9.500 4.900M18 11a6 6 0 0 1-.5 2.400M12 17v4m-3 0h6',
  hangUp: 'M4 15c0-6 16-6 16 0l-1 2-4-1v-2.500c-2-.7-4-.7-6 0V16l-4 1z',
  smile: 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18M8.500 14a4 4 0 0 0 7 0M9 9.500v.1m6-.1v.1',
  sound: 'M5 9.500v5h3l4 3.500V6L8 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  soundOff: 'M5 9.500v5h3l4 3.500V6L8 9.500zM16 10l4 4m0-4-4 4',
  music: 'M9 18V6l10-2v11.500M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0M19 15.500a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0',
  cards: 'M9 6.500 16.500 4.500l3 11-7.500 2zM9 7.500 5 9l2.500 9.500 4.500-1',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.700 4.700M16 6h3.500c0 3-1.500 4.500-3.700 4.700M12 14v4m-4 2h8',
} as const;

export type IconName = keyof typeof PATHS;

interface IconProps {
  name: IconName;
  label?: string;
}

export function Icon({ name, label }: IconProps) {
  return (
    <svg className="icon" viewBox="0 0 24 24" role="img" aria-label={label} aria-hidden={!label}>
      <path d={PATHS[name]} />
    </svg>
  );
}
