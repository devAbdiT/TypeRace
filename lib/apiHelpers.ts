import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

export type ParseBodyResult<T> =
  | { success: true; data: T }
  | { success: false; response: NextResponse };

/**
 * Safely parses and validates the JSON request body against a Zod schema.
 * - Handles malformed JSON gracefully (returns 400 with 'Invalid JSON body')
 * - Maps Zod issues to a friendly `{ error: string, fields: Record<string, string> }` response
 */
export async function parseBody<T>(
  request: Request | NextRequest,
  schema: z.ZodSchema<T>
): Promise<ParseBodyResult<T>> {
  let rawJson: unknown;

  try {
    rawJson = await request.json();
  } catch {
    return {
      success: false,
      response: NextResponse.json(
        { error: 'Invalid JSON body', fields: { _body: 'Malformed JSON payload' } },
        { status: 400 }
      ),
    };
  }

  const result = schema.safeParse(rawJson);

  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const fieldName = issue.path.join('.') || '_form';
      if (!fields[fieldName]) {
        fields[fieldName] = issue.message;
      }
    }

    const firstMessage =
      result.error.issues[0]?.message || 'Validation failed';

    return {
      success: false,
      response: NextResponse.json(
        {
          error: firstMessage,
          fields,
        },
        { status: 400 }
      ),
    };
  }

  return {
    success: true,
    data: result.data,
  };
}

/**
 * Helper to construct a standard HTTP 429 Rate Limit Exceeded response
 * with Retry-After header.
 */
export function rateLimitResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    {
      error: `Slow down! Try again in ${retryAfterSec} seconds.`,
      retryAfter: retryAfterSec,
    },
    {
      status: 429,
      headers: {
        'Retry-After': String(retryAfterSec),
      },
    }
  );
}

