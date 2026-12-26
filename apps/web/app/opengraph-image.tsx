import { ImageResponse } from 'next/og';

export const alt = 'AllArena — Sports Arena Booking & Football Turf Near Me';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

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
          padding: '64px',
          background: 'linear-gradient(135deg, #0D0F0E 0%, #161A18 60%, #1F1214 100%)',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '14px',
              background: '#FF5A5F',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              fontWeight: 900,
              color: '#111312',
            }}
          >
            A
          </div>
          <div style={{ fontSize: '32px', fontWeight: 800, letterSpacing: '-0.02em' }}>
            AllArena
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '940px' }}>
          <div
            style={{
              fontSize: '58px',
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: '-0.03em',
            }}
          >
            Sports Arena &amp; Football Turf Booking Near You
          </div>
          <div style={{ fontSize: '26px', color: '#A1A6A3', lineHeight: 1.4 }}>
            Live court availability · Instant slot confirmation · Football, Cricket &amp; more
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '24px',
            fontSize: '22px',
            color: '#FF5A5F',
            fontWeight: 600,
          }}
        >
          <span>Book Sports Grounds Online</span>
          <span style={{ color: '#A1A6A3', fontWeight: 400 }}>allarena</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
