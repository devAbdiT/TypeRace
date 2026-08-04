'use client';

import React, { useEffect, useState } from 'react';

interface CountdownProps {
  seconds?: number;
  onComplete: () => void;
}

export default function Countdown({ seconds = 3, onComplete }: CountdownProps) {
  const [count, setCount] = useState(seconds);

  useEffect(() => {
    if (count <= 0) {
      onComplete();
      return;
    }

    const timer = setTimeout(() => {
      setCount((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [count, onComplete]);

  return (
    <div className="flex flex-col items-center justify-center py-6 animate-pulse">
      <div className="text-6xl md:text-8xl font-black font-mono text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-teal-300 to-emerald-400">
        {count > 0 ? count : 'GO!'}
      </div>
      <p className="text-slate-400 mt-2 font-mono text-sm uppercase tracking-widest">
        {count > 0 ? 'Get ready to type...' : 'Race Started!'}
      </p>
    </div>
  );
}
