import { NextRequest, NextResponse } from 'next/server';
import { getAuthSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { adminReportActionSchema } from '@/lib/validation';
import { parseBody } from '@/lib/apiHelpers';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const parsed = await parseBody(req, adminReportActionSchema);
  if (!parsed.success) {
    return parsed.response;
  }

  try {
    const { id } = await params;
    const report = await db.report.findUnique({ where: { id } });
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 });
    }

    const { action } = parsed.data;
    const now = new Date();

    if (action === 'dismiss') {
      await db.report.update({
        where: { id },
        data: {
          status: 'dismissed',
          actionedByUserId: session.user.id,
          actionedAt: now,
          actionTaken: 'dismiss',
        },
      });
      return NextResponse.json({ ok: true, status: 'dismissed' });
    }

    const muteDurationMs =
      action === 'mute_7d' ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const mutedUntil = new Date(now.getTime() + muteDurationMs);

    await db.$transaction(async (tx) => {
      if (report.targetUserId) {
        await tx.user.update({
          where: { id: report.targetUserId },
          data: { chatMutedUntil: mutedUntil },
        });
      }

      await tx.report.update({
        where: { id },
        data: {
          status: 'actioned',
          actionedByUserId: session.user.id,
          actionedAt: now,
          actionTaken: action,
        },
      });
    });

    return NextResponse.json({ ok: true, status: 'actioned', mutedUntil: mutedUntil.toISOString() });
  } catch (error) {
    console.error('POST /api/admin/reports/[id] error:', error);
    return NextResponse.json({ error: 'Failed to action report' }, { status: 500 });
  }
}
