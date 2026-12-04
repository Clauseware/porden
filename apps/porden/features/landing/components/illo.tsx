import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cn } from '@/lib/utils';

export type IlloName =
  | 'handoff-stage'
  | 'versions'
  | 'history'
  | 'acceptance'
  | 'receipts'
  | 'approval'
  | 'locked-version'
  | 'handoff-steps'
  | 'receiver'
  | 'handoff-transfer';

/** Each asset draws its art on the left of a 720×460 box and keeps the right for labels, so
 *  it sits off centre once the labels hide. These boxes trim an asset to its art (measured with
 *  getBBox, plus a 12px margin) so it centres in a small frame. Re-measure if an asset changes. */
const crops = {
  approval: '86 77 388 319',
  'handoff-transfer': '120 37 373 363',
  acceptance: '65 20 398 419',
  receipts: '99 60 386 351',
  'locked-version': '73 85 510 312',
  versions: '73 43 374 382',
  receiver: '77 22 390 409',
  'handoff-stage': '116 35 487 400',
} satisfies Partial<Record<IlloName, string>>;

export type CroppableIllo = keyof typeof crops;

const fullBox = 'width="720" height="460" viewBox="0 0 720 460"';

// The animated SVGs live in apps/porden/illos. They are inlined so they can read the
// page's --illos-* colour variables, and IlloPlayback pauses them while off screen.
// `crop` trims an asset to its art. `true` always does, through the viewBox. `'small'` keeps the
// labelled drawing and hands landing.css the box, which trims only while the frame is too small
// for the labels.
export function Illo(
  props:
    | { name: IlloName; crop?: false; className?: string }
    | { name: CroppableIllo; crop: true | 'small'; className?: string },
) {
  const { name, className } = props;
  const svg = readFileSync(join(process.cwd(), 'illos', `${name}.svg`), 'utf8').trim();
  let html = svg;
  if (props.crop) {
    if (!svg.includes(fullBox)) throw new Error(`${name}.svg no longer has its 720×460 box`);
    const box = crops[props.name];
    if (props.crop === 'small') {
      const [x, y, w, h] = box.split(' ');
      html = svg.replace(fullBox, `${fullBox} style="--ix:${x};--iy:${y};--iw:${w};--ih:${h}"`);
    } else {
      html = svg.replace(fullBox, `viewBox="${box}"`);
    }
  }
  return (
    <div
      className={cn('illo', props.crop === 'small' && 'illo--crop-small', className)}
      data-illos=""
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
