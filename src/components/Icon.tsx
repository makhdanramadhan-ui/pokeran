const PATHS = {
  share: 'M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6',
  leave: 'M10 5H5v14h5m4-10 4 3-4 3m4-3H9',
  help: 'M9.500 9.500a2.500 2.500 0 1 1 3.600 2.200c-.7.4-1.100.9-1.100 1.800m0 3v.1M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18',
  close: 'M6 6l12 12M18 6 6 18',
  download: 'M12 4v11m0 0 4-4m-4 4-4-4M5 19h14',
  trophy: 'M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.500c0 3 1.500 4.500 3.700 4.700M16 6h3.500c0 3-1.500 4.500-3.700 4.700M12 14v4m-4 2h8',
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
