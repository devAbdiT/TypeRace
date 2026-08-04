'use client';

import React, { useEffect, useRef } from 'react';

interface TypingBoxProps {
  paragraph: string;
  userInput: string;
  setUserInput: (val: string) => void;
  disabled: boolean;
  onFinish: () => void;
}

export default function TypingBox({
  paragraph,
  userInput,
  setUserInput,
  disabled,
  onFinish,
}: TypingBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [disabled]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const val = e.target.value;

    // Prevent typing past original length
    if (val.length > paragraph.length) return;

    setUserInput(val);

    if (val === paragraph) {
      onFinish();
    }
  };

  // Render colored character highlights
  const renderParagraph = () => {
    return paragraph.split('').map((char, index) => {
      let colorClass = 'text-slate-400';

      if (index < userInput.length) {
        if (userInput[index] === char) {
          colorClass = 'text-emerald-400 font-medium bg-emerald-950/40 rounded-sm';
        } else {
          colorClass = 'text-rose-400 bg-rose-950/60 font-bold underline decoration-rose-500';
        }
      } else if (index === userInput.length && !disabled) {
        colorClass = 'text-cyan-300 underline decoration-cyan-400 decoration-2 animate-pulse bg-cyan-950/30';
      }

      return (
        <span key={index} className={`transition-all duration-75 ${colorClass}`}>
          {char}
        </span>
      );
    });
  };

  return (
    <div className="w-full space-y-4">
      <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl backdrop-blur-md min-h-[120px] text-lg md:text-xl font-mono leading-relaxed tracking-wide select-none">
        {renderParagraph()}
      </div>

      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={userInput}
          onChange={handleChange}
          disabled={disabled}
          placeholder={disabled ? 'Wait for countdown to start typing...' : 'Start typing here...'}
          className="w-full px-5 py-4 rounded-xl bg-slate-950/90 border border-slate-800 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 text-slate-100 placeholder-slate-500 font-mono text-lg transition-all duration-200 outline-none disabled:opacity-50 disabled:cursor-not-allowed"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck="false"
        />
      </div>
    </div>
  );
}
