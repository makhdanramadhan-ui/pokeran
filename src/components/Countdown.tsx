import { useEffect, useState } from 'react';

export function Countdown({ remaining }: { remaining: number }) {
  const [seconds, setSeconds] = useState(() => Math.ceil(remaining / 1000));

  useEffect(() => {
    const endsAt = performance.now() + remaining;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)));
    }, 250);
    return () => window.clearInterval(timer);
  }, [remaining]);

  return <span className="countdown">{seconds}</span>;
}
