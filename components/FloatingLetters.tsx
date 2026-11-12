'use client';

import { useEffect, useRef } from 'react';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789<>{}[]()=>'.split('');

export default function FloatingLetters() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const COUNT = 20;
    const spans: HTMLSpanElement[] = [];

    for (let i = 0; i < COUNT; i++) {
      const span = document.createElement('span');
      span.className = 'floating-letter';
      span.textContent = LETTERS[Math.floor(Math.random() * LETTERS.length)];

      const size = Math.random() * 14 + 10; // 10–24px
      const left = Math.random() * 100;     // 0–100vw
      const duration = Math.random() * 15 + 12; // 12–27s
      const delay = Math.random() * -20;    // start at a random point in cycle

      span.style.cssText = `
        font-size: ${size}px;
        left: ${left}vw;
        animation-duration: ${duration}s;
        animation-delay: ${delay}s;
        opacity: 0;
      `;

      container.appendChild(span);
      spans.push(span);
    }

    return () => {
      spans.forEach((s) => s.remove());
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 overflow-hidden pointer-events-none z-0"
    />
  );
}

