import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'TypeRace — Real-time Multiplayer Typing';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const SAMPLE_LEADERBOARD = [
  { rank: '1', name: 'dawit_dev', tier: 'Diamond', wpm: '124 WPM', acc: '99.1%' },
  { rank: '2', name: 'sara_types', tier: 'Platinum', wpm: '112 WPM', acc: '98.4%' },
  { rank: '3', name: 'abdi_codes', tier: 'Gold', wpm: '98 WPM', acc: '97.8%' },
];

export default function OpenGraphImage() {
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
          padding: '56px 64px',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Top Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '16px',
                backgroundColor: '#3B82F6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '34px',
                fontWeight: 900,
                color: '#FFFFFF',
              }}
            >
              T
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '38px', fontWeight: 800, letterSpacing: '-0.02em' }}>
                TypeRace
              </span>
              <span style={{ fontSize: '18px', color: '#94A3B8' }}>
                Real-Time Multiplayer Typing Battles
              </span>
            </div>
          </div>
          <div
            style={{
              padding: '10px 20px',
              borderRadius: '999px',
              border: '1px solid #2A2A2A',
              backgroundColor: '#1A1A1A',
              color: '#60A5FA',
              fontSize: '18px',
              fontWeight: 700,
            }}
          >
            Next.js 16 · Prisma 7 · Pusher
          </div>
        </div>

        {/* Center Tagline + Sample Leaderboard */}
        <div style={{ display: 'flex', gap: '40px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '14px' }}>
            <div style={{ fontSize: '46px', fontWeight: 800, lineHeight: 1.15 }}>
              Race friends &amp; global opponents live.
            </div>
            <div style={{ fontSize: '21px', color: '#94A3B8', lineHeight: 1.4 }}>
              Server-verified anti-cheat, Elo ratings, Daily Challenge, Ghost Replays, and Amharic
              IME support.
            </div>
          </div>

          <div
            style={{
              width: '440px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              padding: '22px',
              borderRadius: '20px',
              backgroundColor: '#1A1A1A',
              border: '1px solid #2A2A2A',
            }}
          >
            <div style={{ fontSize: '14px', color: '#64748B', fontWeight: 700 }}>
              LIVE RANKED LEADERBOARD
            </div>
            {SAMPLE_LEADERBOARD.map((row) => (
              <div
                key={row.rank}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#0F0F0F',
                  border: '1px solid #262626',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ color: '#60A5FA', fontWeight: 800, fontSize: '18px' }}>
                    #{row.rank}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: '18px' }}>{row.name}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <span style={{ color: '#10B981', fontWeight: 800, fontSize: '18px' }}>
                    {row.wpm}
                  </span>
                  <span style={{ color: '#94A3B8', fontSize: '15px' }}>{row.acc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '18px',
            color: '#64748B',
            borderTop: '1px solid #262626',
            paddingTop: '18px',
          }}
        >
          <span>Up to 8 players · Quick Match · Classic · Words · Time · Code · Amharic</span>
          <span style={{ color: '#3B82F6', fontWeight: 700 }}>github.com/devAbdiT/TypeRace</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
