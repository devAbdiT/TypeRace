import Link from 'next/link';
import { getLivePublicRooms } from '@/lib/liveRooms';
import { Radio, Users, Clock, Eye, Zap } from 'lucide-react';

export default async function LiveNowSection() {
  let rooms: Awaited<ReturnType<typeof getLivePublicRooms>> = [];
  try {
    rooms = await getLivePublicRooms();
  } catch {
    rooms = [];
  }

  const featured = rooms.slice(0, 3);

  return (
    <section aria-labelledby="live-now-heading" className="py-10 space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Radio className="w-5 h-5 text-rose-400" />
          <h2 id="live-now-heading" className="font-heading text-2xl font-bold text-white">
            Live now
          </h2>
        </div>
        <Link
          href="/live"
          className="text-sm font-mono text-slate-400 hover:text-white transition-colors"
        >
          View all →
        </Link>
      </div>

      {featured.length === 0 ? (
        <div className="rounded-2xl bg-[#11151e] border border-[#252e40] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center sm:text-left">
            <p className="font-semibold text-white">No races right now, start one!</p>
            <p className="text-sm text-slate-400">
              Jump into Quick Match and race opponents at your skill level.
            </p>
          </div>
          <Link
            href="/play"
            className="min-h-[44px] px-5 py-2.5 rounded-xl brand-gradient-btn text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0"
          >
            <Zap className="w-4 h-4 fill-white" /> Find Race
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {featured.map((room) => (
            <div
              key={room.id}
              className="rounded-2xl bg-[#11151e] border border-[#252e40] hover:border-blue-500/40 p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5"
            >
              <div className="space-y-2 font-mono">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold">
                    {room.status === 'WAITING' ? 'STARTING' : 'LIVE'}
                  </span>
                  <span className="text-xs text-slate-400 uppercase">{room.mode}</span>
                </div>
                <div className="text-lg font-bold text-white">Room {room.code}</div>
                <div className="flex items-center gap-4 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    {room.playerCount}/{room.maxPlayers}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    {room.elapsedSec}s
                  </span>
                </div>
              </div>
              <Link
                href={`/watch/${room.code}`}
                className="min-h-[44px] rounded-xl bg-[#181e2b] hover:bg-blue-600 text-slate-200 hover:text-white text-xs font-mono font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Eye className="w-4 h-4" /> Watch
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
