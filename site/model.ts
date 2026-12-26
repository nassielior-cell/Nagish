// SPDX-License-Identifier: MPL-2.0
import { legal } from './legal.ts';
import { validateConfig } from '../src/config.ts';
import { normalizeColor } from '../src/theme.ts';
import { statementURL } from '../src/url.ts';
import type { Language, Statement } from '../src/types.ts';
import { publicSettings } from './settings.ts';
export const SOURCE = 'https://github.com/nassielior-cell/Nagish/tree/v0.5.9';
export const escapeHTML = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );
export interface Draft {
  language: 'auto' | Language;
  defaultLanguage: Language;
  color: string;
  position: 'left' | 'right';
  offset: number;
  statementUrl: string;
  statementChoice?: 'existing' | 'none';
  statementAcknowledged?: boolean;
}
export function validateDraft(raw: Draft): Draft {
  if (
    !['auto', 'he', 'en'].includes(raw.language) ||
    !['he', 'en'].includes(raw.defaultLanguage) ||
    !['left', 'right'].includes(raw.position) ||
    !Number.isInteger(raw.offset) ||
    raw.offset < 16 ||
    raw.offset > 240
  )
    throw new Error('Invalid display options.');
  return {
    ...raw,
    color: normalizeColor(raw.color),
    statementUrl: raw.statementChoice === 'none' ? '' : (statementURL(raw.statementUrl) ?? ''),
  };
}
export function snippet(raw: Draft, origin: string): string {
  const draft = validateDraft(raw),
    url = new URL(origin);
  if (
    !(draft.statementChoice === 'existing' && draft.statementUrl) &&
    !(draft.statementChoice === 'none' && draft.statementAcknowledged === true)
  )
    throw new Error(
      'Choose an existing statement with its URL, or acknowledge installation without one.',
    );
  if (
    url.protocol !== 'https:' &&
    !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
  )
    throw new Error('Installation requires HTTPS.');
  return `<!-- Nagish · MPL-2.0 · ${SOURCE} -->\n<script defer crossorigin="anonymous" referrerpolicy="no-referrer" src="${escapeHTML(url.origin)}/widget/loader.js"\n  data-aw-color="${draft.color}" data-aw-language="${draft.language}"\n  data-aw-default-language="${draft.defaultLanguage}" data-aw-position="${draft.position}"\n  data-aw-offset="${draft.offset}"${draft.statementUrl ? `\n  data-aw-statement-url="${escapeHTML(draft.statementUrl)}"` : ''}></script>`;
}
export function draftProblems(
  raw: Partial<Statement>,
): ('organization' | 'contact-email' | 'contact-phone' | 'contact')[] {
  const problems: ('organization' | 'contact-email' | 'contact-phone' | 'contact')[] = [];
  if (!raw.organization?.trim()) problems.push('organization');
  const email = raw.contact?.email?.trim() ?? '';
  const phone = raw.contact?.phone?.trim() ?? '';
  if (email) {
    try {
      publicSettings({ accessibilityContactEmail: email });
    } catch {
      problems.push('contact-email');
    }
  }
  if (phone && (!/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))))
    problems.push('contact-phone');
  if (!email && !phone) problems.push('contact');
  return problems;
}
export function statementHTML(language: Language, raw: Partial<Statement>): string {
  if (draftProblems(raw).length)
    throw new Error('Incomplete draft: supply the organization and valid owner contact details.');
  const s = validateConfig({ statements: { [language]: raw } }).statements[language]!;
  const t = (en: string, he: string) => (language === 'he' ? he : en);
  const p = (value: string) => `<p>${escapeHTML(value)}</p>`;
  const section = (title: string, body: string) =>
    `<section><h2>${escapeHTML(title)}</h2>${body}</section>`;
  const list = (items: string[]) =>
    items.length ? `<ul>${items.map((item) => `<li>${escapeHTML(item)}</li>`).join('')}</ul>` : '';
  const optional = (title: string, value: string | string[]) => {
    const body = Array.isArray(value) ? list(value) : value ? p(value) : '';
    return body ? section(title, body) : '';
  };
  return `<article lang="${language}" dir="${language === 'he' ? 'rtl' : 'ltr'}">
<h1>${t('Accessibility statement draft', 'טיוטת הצהרת נגישות')} — ${escapeHTML(s.organization)}</h1>
${p(legal(language).statement)}
${section(t('Suggested owner commitment — approve before publication', 'נוסח מוצע להתחייבות בעלי האתר — לאישור לפני פרסום'), p(legal(language).commitment) + p(legal(language).feedback))}
${optional(t('Owner-supplied accessibility target · verify applicability', 'יעד נגישות שמסרו בעלי האתר · יש לבדוק התאמה'), s.target)}
${optional(t('Measures reported by the owner', 'התאמות שדווחו על ידי בעלי האתר'), s.measures)}
${optional(t('Known limitations and alternatives', 'מגבלות ידועות וחלופות'), s.limitations)}
${section(t('Assessment evidence · professional review', 'ראיות לבדיקה · לבדיקה מקצועית'), p(s.evidence || t('No assessment evidence was supplied. Conformance has not been verified by this helper.', 'לא נמסרו ראיות לבדיקה. העזר הזה לא אימת עמידה בדרישות.')))}
${optional(t('Tested environments reported by the owner', 'סביבות בדיקה שדווחו על ידי בעלי האתר'), s.environments)}
${section(t('Owner contact for accessibility feedback and assistance', 'פנייה לבעלי האתר בנושא נגישות וסיוע'), [s.contact.name, s.contact.email, s.contact.phone].filter(Boolean).map(p).join(''))}
${optional(t('Physical accessibility arrangements, where relevant', 'הסדרי נגישות פיזיים, אם רלוונטי'), s.physical)}
${s.updated ? p(t('Owner-supplied review date: ', 'תאריך בדיקה שמסרו בעלי האתר: ') + s.updated) : ''}
</article>`;
}
