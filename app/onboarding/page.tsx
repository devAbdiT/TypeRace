import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import OnboardingForm from '@/components/OnboardingForm';
import FloatingLetters from '@/components/FloatingLetters';
import { UserCheck } from 'lucide-react';

export default async function OnboardingPage() {
  const session = await requireAuth();

  // If the user already chose a username, send them straight to the lobby
  if (session.user.username) {
    redirect('/');
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <FloatingLetters />

      <div className="w-full max-w-md z-10 p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
            <UserCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold font-mono text-white">Welcome to TypeRace!</h1>
          <p className="text-sm text-slate-400">
            Pick a unique public handle. This will appear on the global leaderboard and in multiplayer rooms.
          </p>
        </div>

        <OnboardingForm />
      </div>
    </main>
  );
}
