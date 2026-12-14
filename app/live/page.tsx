'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import type { LiveRoomSummary } from '@/lib/liveRooms';
import { Radio, Eye, Users, Shield, Clock, Play } from 'lucide-react';

export default function LiveRacesPage() {
  const [rooms, setRooms] = useState<LiveRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchLive = async () => {
      try {
        const res = await fetch('/api/rooms/live', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.rooms)) {
          setRooms(data.rooms);
        }
      } catch {
        // Ignore transient poll errors
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchLive();
    // Poll every 5 seconds instead of opening a Pusher connection to preserve the 100-connection free limit
    const interval = setInterval(fetchLive, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <div className="w-full max-w-4xl z-10 space-y-6 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <Radio className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black font-mono text-white">Live Races</h1>
              <p className="text-xs font-mono text-slate-400">
                Watch public ranked matches live — refreshes every 5s
              </p>
            </div>
          </div>

          <Link
            href="/play"
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-white" /> Find Race
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-40 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] animate-pulse"
              />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="p-10 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] text-center space-y-4">
            <Eye className="w-10 h-10 text-slate-500 mx-auto" />
            <p className="font-mono text-base font-bold text-white">
              No races right now. Start one!
            </p>
            <Link
              href="/play"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold"
            >
              <Play className="w-3.5 h-3.5 fill-white" /> Start Quick Match
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="p-5 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] hover:border-blue-500/40 transition-all flex flex-col justify-between gap-4 shadow-xl"
              >
                <div className="space-y-2 font-mono">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300">
                      {room.status === 'WAITING' ? 'STARTING SOON' : 'LIVE'}
                    </span>
                    <span className="text-xs text-slate-400 uppercase">{room.mode}</span>
                  </div>

                  <div className="text-lg font-black text-white">Room {room.code}</div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-blue-400" />
                      {room.playerCount}/{room.maxPlayers}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-purple-400" />
                      Avg {room.avgRating}
                    </span>
                    {room.elapsedSec > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        {room.elapsedSec}s
                      </span>
                    )}
                  </div>
                </div>

                <Link
                  href={`/watch/${room.code}`}
                  className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <Eye className="w-4 h-4" /> Watch Live
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
