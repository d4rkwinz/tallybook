import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Font scaling stays on everywhere: no file may turn it off for a Text, as a
// prop, a style or a default prop, or cap it with the size multiplier prop.
// The patterns are built from parts so that this file does not match itself.

const FONT_SCALE_OFF = /allowFontScaling\s*(?:=\s*\{\s*false\s*\}|:\s*false)/;
const FONT_SCALE_CAP = new RegExp(['maxFontSize', 'Multiplier'].join(''));

/** Every non-test .ts and .tsx file under a directory. */
export function nonTestSources(directory: string): string[] {
  if (!existsSync(directory)) {
    return [];
  }
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return nonTestSources(path);
    }
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

/** What a source turns off or caps, as "<name> turns off font scaling" or "<name> caps font scaling". */
export function fontScaleLimits(name: string, source: string): string[] {
  return [
    ...(FONT_SCALE_OFF.test(source) ? [`${name} turns off font scaling`] : []),
    ...(FONT_SCALE_CAP.test(source) ? [`${name} caps font scaling`] : []),
  ];
}
