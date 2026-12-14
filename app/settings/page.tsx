import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import DeleteAccountButton from '@/components/DeleteAccountButton';
import MutedPlayersManager from '@/components/MutedPlayersManager';
import { ArrowLeft, Settings, ShieldAlert, User } from 'lucide-react';

export default async function SettingsPage() {
  const session = await requireAuth();

  if (!session.user.username) {
    redirect('/onboarding');
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />

      <div className="w-full max-w-2xl space-y-6 z-10 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Lobby
        </Link>

        <div className="p-6 md:p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-[#2A2A2A]">
            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold font-mono text-white">Account Settings</h1>
              <p className="text-xs text-slate-400 font-mono">Manage your TypeRace profile</p>
            </div>
          </div>

          <div className="space-y-4 font-mono text-sm">
            <div className="flex items-center justify-between p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
              <span className="text-slate-400 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-400" /> Public Handle
              </span>
              <span className="font-bold text-white">@{session.user.username}</span>
            </div>

            {session.user.email && (
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#141414] border border-[#2A2A2A]">
                <span className="text-slate-400">Email</span>
                <span className="text-slate-200">{session.user.email}</span>
              </div>
            )}
          </div>

          <MutedPlayersManager />

          <div className="pt-6 border-t border-[#2A2A2A] space-y-3">
            <div className="flex items-center gap-2 text-rose-400 font-mono text-xs uppercase tracking-wider font-bold">
              <ShieldAlert className="w-4 h-4" /> Danger Zone
            </div>
            <p className="text-xs text-slate-400 font-mono">
              Deleting your account removes your login profile. Past leaderboard scores are kept anonymously.
            </p>
            <DeleteAccountButton />
          </div>
        </div>
      </div>
    </main>
  );
}
