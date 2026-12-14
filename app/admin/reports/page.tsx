import { requireAdmin } from '@/lib/auth';
import { db } from '@/lib/db';
import Navbar from '@/components/Navbar';
import FloatingLetters from '@/components/FloatingLetters';
import AdminReportsClient from '@/components/AdminReportsClient';

export default async function AdminReportsPage() {
  await requireAdmin();

  const reports = await db.report.findMany({
    where: { status: 'open' },
    include: {
      room: { select: { code: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <main className="min-h-screen bg-[#0F0F0F] text-slate-100 flex flex-col items-center p-4 relative overflow-hidden">
      <FloatingLetters />
      <Navbar />
      <AdminReportsClient
        initialReports={reports.map((r) => ({
          id: r.id,
          roomCode: r.room.code,
          reason: r.reason,
          details: r.details,
          targetPlayerId: r.targetPlayerId,
          targetUserId: r.targetUserId,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </main>
  );
}
