import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Image routes and the manifest cannot read CSS variables. This reads the brand tokens from globals.css. */
export function brandColors() {
  const css = readFileSync(join(process.cwd(), 'app', 'globals.css'), 'utf8');
  function token(name: string) {
    const match = css.match(new RegExp(`--brand-${name}:\\s*(#[0-9a-f]{6})`, 'i'));
    if (!match) throw new Error(`Brand token --brand-${name} is missing from globals.css.`);
    return match[1];
  }
  return {
    lavender: token('lavender'),
    nearBlack: token('near-black'),
    offWhite: token('off-white'),
  };
}
