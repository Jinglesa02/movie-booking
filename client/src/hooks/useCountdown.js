import { useEffect, useState } from 'react';

export function useCountdown(targetIsoString) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    if (!targetIsoString) return 0;
    return Math.max(0, Math.floor((new Date(targetIsoString).getTime() - Date.now()) / 1000));
  });

  useEffect(() => {
    if (!targetIsoString) {
      setSecondsLeft(0);
      return undefined;
    }

    const update = () => {
      const diff = Math.max(0, Math.floor((new Date(targetIsoString).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [targetIsoString]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return {
    secondsLeft,
    formatted: `${minutes}:${seconds}`,
    isExpired: Boolean(targetIsoString) && secondsLeft === 0,
  };
}
