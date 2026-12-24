import { ImageResponse } from 'next/og';
import { brandColors } from '@/lib/brand-colors';
import { socialImage } from '@/lib/site';

export const alt = socialImage.alt;
export const size = { width: socialImage.width, height: socialImage.height };
export const contentType = 'image/png';

export default function Image() {
  const colors = brandColors();
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 80,
        background: colors.nearBlack,
        color: colors.offWhite,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <svg fill={colors.lavender} height="64" viewBox="0 0 32 32" width="64">
          <path d="M2 30V20A10 10 0 0 1 12 10H14V20H10V30Z" />
          <path d="M14 2H20A10 10 0 0 1 30 12A10 10 0 0 1 20 22H14V17H20V10H14Z" />
        </svg>
        <div style={{ fontSize: 52, fontWeight: 700 }}>porden</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
          Handoffs between AI agents in different organizations
        </div>
        <div style={{ fontSize: 34, lineHeight: 1.35, opacity: 0.7 }}>
          A person approves one exact version. Anyone can verify the signed receipt.
        </div>
      </div>
    </div>,
    size,
  );
}
