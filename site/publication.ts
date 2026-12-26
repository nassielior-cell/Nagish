// SPDX-License-Identifier: MPL-2.0
import { escapeHTML } from './model.ts';
import type { Language } from '../src/types.ts';

export type Publication = { origin: string; status: 'prepared' | 'public' };
export function publicationHeaders(source: string, status: Publication['status']): string {
  // Pages treats repeated URL patterns as replacements. Preserve the existing security block.
  const rule = status === 'prepared' ? /^\/\*\r?\n/m : /^\/preview\/\*\r?\n/m;
  if (!rule.test(source)) throw new Error('Missing publication header rule');
  return source.replace(rule, (line) => line + '  X-Robots-Tag: noindex, nofollow\n');
}
export function publicationSettings(value: unknown): Publication {
  if (!value || typeof value !== 'object') throw new Error('Invalid publication settings');
  const origin = Reflect.get(value, 'origin');
  const status = Reflect.get(value, 'status');
  if (typeof origin !== 'string' || !['prepared', 'public'].includes(status))
    throw new Error('Invalid publication settings');
  const url = new URL(origin);
  if (url.protocol !== 'https:' || url.origin !== origin || url.username || url.password)
    throw new Error('Publication requires a root HTTPS origin');
  return { origin, status };
}
export function publicationMetadata(lang: Language, page: string, publication?: Publication) {
  const origin = publication?.origin ?? '';
  const route = page ? page + '/' : '';
  return `${publication?.status === 'public' ? '' : '<meta name="robots" content="noindex, nofollow">'}${origin ? `<link rel="canonical" href="${escapeHTML(origin)}/${lang}/${route}">` : ''}<link rel="alternate" hreflang="he" href="${origin}/he/${route}"><link rel="alternate" hreflang="en" href="${origin}/en/${route}"><link rel="alternate" hreflang="x-default" href="${origin}/">`;
}
