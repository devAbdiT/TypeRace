import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getRandomParagraph } from '@/lib/paragraphs';

// POST /api/rooms - Create a room
export async function POST() {
  try {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    const paragraph = getRandomParagraph();

    const room = await db.room.create({
      data: {
        code,
        paragraph,
        status: 'WAITING',
      },
      include: {
        players: true,
      },
    });

    return NextResponse.json(room, { status: 201 });
  } catch (error) {
    console.error('Error creating room:', error);
    return NextResponse.json({ error: 'Failed to create room' }, { status: 500 });
  }
}
