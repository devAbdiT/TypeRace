import { NextResponse } from 'next/server';
import { getLivePublicRooms } from '@/lib/liveRooms';

// Next.js 16 Route Segment Config: cache live room list for 5 seconds
// to avoid hitting Postgres on every /live poll while keeping listings fresh.
export const revalidate = 5;

export async function GET() {
  try {
    const rooms = await getLivePublicRooms();
    return NextResponse.json({ rooms });
  } catch (error) {
    console.error('GET /api/rooms/live error:', error);
    return NextResponse.json({ rooms: [] }, { status: 500 });
  }
}
