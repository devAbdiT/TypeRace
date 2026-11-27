import { NextRequest, NextResponse } from 'next/server';
import { tryAutoStartRoom } from '@/lib/matchmaking';

// POST /api/rooms/[roomId]/auto-start — Idempotent lazy auto-start when timer hits 0
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { roomId } = await params;
    const result = await tryAutoStartRoom(roomId.trim());
    return NextResponse.json(result);
  } catch (error) {
    console.error('Auto-start error:', error);
    return NextResponse.json({ error: 'Auto-start check failed' }, { status: 500 });
  }
}
