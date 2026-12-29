import { useEffect, useState } from 'react';
import { gameAudio } from '../audio/gameAudio.ts';

const TICKING_SECONDS = 4;

interface CountdownProps {
  remaining: number;
  isTicking?: boolean;
}

export function Countdown({ remaining, isTicking = false }: CountdownProps) {
  const [seconds, setSeconds] = useState(() => Math.ceil(remaining / 1000));

  useEffect(() => {
    const endsAt = performance.now() + remaining;
    const timer = window.setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((endsAt - performance.now()) / 1000)));
    }, 200);
    return () => window.clearInterval(timer);
  }, [remaining]);

  useEffect(() => {
    if (isTicking && seconds > 0 && seconds <= TICKING_SECONDS) gameAudio.play('tick');
  }, [isTicking, seconds]);

  return <span className="countdown">{seconds}</span>;
}
