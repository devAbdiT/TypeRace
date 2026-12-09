import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getAuthSession } from '@/lib/auth';
import { sanitizeText } from '@/lib/textSanitizer';

const MAX_SAVED_CUSTOM_TEXTS = 10;

const saveCustomTextSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(40),
  text: z.string().min(1),
});

// GET /api/custom-texts — List authenticated user's saved custom texts (up to 10)
export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ texts: [] });
    }

    const texts = await db.customText.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: MAX_SAVED_CUSTOM_TEXTS,
    });

    return NextResponse.json({ texts });
  } catch (error) {
    console.error('Error fetching custom texts:', error);
    return NextResponse.json({ texts: [] }, { status: 500 });
  }
}

// POST /api/custom-texts — Save a custom text (max 10 per user)
export async function POST(req: NextRequest) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Sign in to save custom texts' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = saveCustomTextSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const sanitized = sanitizeText(parsed.data.text);
    if (!sanitized.ok) {
      return NextResponse.json({ error: sanitized.error }, { status: 400 });
    }

    const existingCount = await db.customText.count({
      where: { userId: session.user.id },
    });

    if (existingCount >= MAX_SAVED_CUSTOM_TEXTS) {
      return NextResponse.json(
        { error: `You can save up to ${MAX_SAVED_CUSTOM_TEXTS} custom texts.` },
        { status: 409 }
      );
    }

    const saved = await db.customText.create({
      data: {
        userId: session.user.id,
        title: parsed.data.title,
        text: sanitized.text,
      },
    });

    return NextResponse.json({ ok: true, saved }, { status: 201 });
  } catch (error) {
    console.error('Error saving custom text:', error);
    return NextResponse.json({ error: 'Failed to save custom text' }, { status: 500 });
  }
}
