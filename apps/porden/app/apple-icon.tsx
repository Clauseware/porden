import { ImageResponse } from 'next/og';
import { brandColors } from '@/lib/brand-colors';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function Icon() {
  const colors = brandColors();
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: colors.nearBlack,
      }}
    >
      <svg fill={colors.lavender} height="124" viewBox="0 0 32 32" width="124">
        <path d="M2 30V20A10 10 0 0 1 12 10H14V20H10V30Z" />
        <path d="M14 2H20A10 10 0 0 1 30 12A10 10 0 0 1 20 22H14V17H20V10H14Z" />
      </svg>
    </div>,
    size,
  );
}
