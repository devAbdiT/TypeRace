import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthSession } from '@/lib/auth';
import SignInButtons from '@/components/SignInButtons';
import FloatingLetters from '@/components/FloatingLetters';
import { ArrowLeft, Keyboard, AlertCircle } from 'lucide-react';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const session = await getAuthSession();
  const { error, callbackUrl } = await searchParams;

  if (session?.user) {
    if (!session.user.username) {
      redirect('/onboarding');
    }
    redirect(callbackUrl || '/');
  }

  let errorMessage: string | null = null;
  if (error === 'OAuthAccountNotLinked') {
    errorMessage =
      'An account with this email already exists using a different sign-in provider. Please sign in with the provider you originally used.';
  } else if (error) {
    errorMessage = 'Authentication failed. Please try signing in again.';
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <FloatingLetters />

      <div className="w-full max-w-md z-10 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Lobby
        </Link>

        <div className="p-8 rounded-2xl bg-[#1A1A1A] border border-[#2A2A2A] shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400">
              <Keyboard className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-extrabold font-mono text-white">Sign in to TypeRace</h1>
            <p className="text-sm text-slate-400">
              Save your WPM history, claim your handle, and track your progress.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/40 text-red-200 text-xs font-mono flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <SignInButtons callbackUrl={callbackUrl || '/'} />

          <div className="pt-2 border-t border-[#2A2A2A] text-center">
            <Link
              href="/"
              className="text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
            >
              Or continue playing as a guest →
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
