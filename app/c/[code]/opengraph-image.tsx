import { ImageResponse } from 'next/og';
import { db } from '@/lib/db';
import { getTier } from '@/lib/tiers';

export const alt = 'TypeRace Challenge';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function ChallengeOpenGraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const challenge = await db.challenge.findUnique({
    where: { code: code.toLowerCase() },
    include: {
      creator: {
        select: { username: true, rating: true },
      },
    },
  });

  const targetWpm = challenge?.targetWpm ?? 80;
  const creatorName = challenge?.creator?.username || 'Deleted user';
  const tier = getTier(challenge?.creator?.rating ?? 1000);
  const mode = challenge?.mode ?? 'classic';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#0F0F0F',
          color: '#F1F5F9',
          padding: '64px 72px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '14px',
                backgroundColor: '#3B82F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '32px',
                fontWeight: 900,
                color: '#FFFFFF',
              }}
            >
              T
            </div>
            <span style={{ fontSize: '34px', fontWeight: 800 }}>TypeRace Challenge</span>
          </div>
          <div
            style={{
              padding: '10px 22px',
              borderRadius: '999px',
              backgroundColor: '#1A1A1A',
              border: '1px solid #2A2A2A',
              color: '#94A3B8',
              fontSize: '20px',
              fontWeight: 700,
            }}
          >
            {mode.toUpperCase()}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div style={{ fontSize: '96px', fontWeight: 900, color: '#3B82F6', lineHeight: 1 }}>
            Beat {targetWpm} WPM
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '36px' }}>
            <span style={{ color: '#E2E8F0', fontWeight: 700 }}>by {creatorName}</span>
            <span
              style={{
                padding: '6px 18px',
                borderRadius: '999px',
                backgroundColor: '#1A1A1A',
                border: '1px solid #334155',
                fontSize: '24px',
                color: '#FBBF24',
                fontWeight: 700,
              }}
            >
              {tier.icon} {tier.name}
            </span>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '22px',
            color: '#64748B',
            borderTop: '1px solid #262626',
            paddingTop: '20px',
          }}
        >
          <span>No signup required · Play as guest or signed-in racer</span>
          <span style={{ color: '#10B981', fontWeight: 700 }}>/c/{code.toLowerCase()}</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
