'use client';

import { useSyncExternalStore } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const STORAGE_KEY = 'typerace-muted';
const MUTE_EVENT = 'typerace-mute-change';

function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(MUTE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(MUTE_EVENT, callback);
  };
}

function getSnapshot(): boolean {
  return localStorage.getItem(STORAGE_KEY) === 'true';
}

function getServerSnapshot(): boolean {
  return false;
}

export function useMutedPreference(): [boolean, () => void] {
  const muted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleMute = () => {
    const next = !getSnapshot();
    localStorage.setItem(STORAGE_KEY, String(next));
    window.dispatchEvent(new Event(MUTE_EVENT));
  };

  return [muted, toggleMute];
}

export default function MuteButton() {
  const [muted, toggleMute] = useMutedPreference();

  return (
    <button
      type="button"
      onClick={toggleMute}
      title={muted ? 'Unmute sounds' : 'Mute sounds'}
      className="p-2.5 rounded-xl bg-[#1A1A1A] border border-[#2A2A2A] text-slate-400 hover:text-white hover:border-slate-600 transition-all duration-200"
      aria-label={muted ? 'Unmute' : 'Mute'}
    >
      {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-blue-400" />}
    </button>
  );
}
