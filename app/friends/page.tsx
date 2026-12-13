import { requireAuth } from '@/lib/auth';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import FriendsClient from '@/components/FriendsClient';

export default async function FriendsPage() {
  await requireAuth();

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />
      <FriendsClient />
    </main>
  );
}
