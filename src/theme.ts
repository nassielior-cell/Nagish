// SPDX-License-Identifier: MPL-2.0
export const DEFAULT_ACCENT = '#67d4ed';
export interface ThemeTokens {
  accent: string;
  hover: string;
  foreground: string;
  soft: string;
  border: string;
  ink: string;
  focus: string;
}
export function normalizeColor(value: unknown): string {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))
    throw new Error('Use a six-digit hex color, for example #67d4ed.');
  return value.toLowerCase();
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function luminance(hex: string): number {
  return rgb(hex).reduce((sum, channel, i) => {
    const v = channel / 255;
    return (
      sum + (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i]!
    );
  }, 0);
}
export function contrast(a: string, b: string): number {
  const x = luminance(normalizeColor(a)),
    y = luminance(normalizeColor(b));
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function mix(hex: string, target: string, amount: number): string {
  const end = rgb(target);
  return `#${rgb(hex)
    .map((v, i) =>
      Math.round(v + (end[i]! - v) * amount)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
export function deriveTheme(value: unknown = DEFAULT_ACCENT): ThemeTokens {
  const accent = normalizeColor(value);
  const foreground =
    contrast(accent, '#102a43') >= 4.5
      ? '#102a43'
      : contrast(accent, '#ffffff') >= 4.5
        ? '#ffffff'
        : '#000000';
  // Hover moves toward the contrasting background while preserving the selected foreground.
  const hover = mix(accent, foreground === '#ffffff' ? '#000000' : '#ffffff', 0.12);
  const soft = mix(accent, '#ffffff', 0.91);
  let ink = accent;
  while (contrast(ink, '#ffffff') < 5.0 || contrast(ink, soft) < 4.5)
    ink = mix(ink, '#000000', 0.12);
  let border = accent;
  while (contrast(border, soft) < 3) border = mix(border, '#000000', 0.12);
  return { accent, hover, foreground, soft, border, ink, focus: ink };
}
export function applyTheme(element: HTMLElement, tokens: ThemeTokens) {
  for (const [key, value] of Object.entries(tokens))
    element.style.setProperty(`--aw-${key}`, normalizeColor(value));
}
