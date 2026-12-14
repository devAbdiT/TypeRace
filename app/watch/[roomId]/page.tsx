import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import SpectateClient from '@/components/SpectateClient';

export default async function WatchRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ overlay?: string; theme?: string }>;
}) {
  const { roomId } = await params;
  const query = await searchParams;
  const isOverlay = query.overlay === '1';
  const theme = query.theme === 'light' ? 'light' : 'dark';

  if (isOverlay) {
    return (
      <main className="min-h-screen bg-transparent flex items-start justify-center p-2">
        <SpectateClient roomId={roomId} overlay theme={theme} />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />
      <SpectateClient roomId={roomId} />
    </main>
  );
}
