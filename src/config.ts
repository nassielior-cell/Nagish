// SPDX-License-Identifier: MPL-2.0
import type { Config, Statement } from './types.ts';
import { statementURL } from './url.ts';
import { DEFAULT_ACCENT, normalizeColor } from './theme.ts';
export const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const string = (value: unknown, fallback = '', limit = 500) =>
  typeof value === 'string' ? value.slice(0, limit) : fallback;
const list = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .filter((v): v is string => typeof v === 'string')
        .slice(0, 20)
        .map((v) => v.slice(0, 1000))
    : [];
function date(value: unknown): string {
  const text = string(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return '';
  const parsed = new Date(`${text}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === text
    ? text
    : '';
}
function statement(value: unknown): Statement | undefined {
  if (value === undefined || value === null) return;
  const r = record(value),
    contact = record(r.contact);
  const evidence = string(r.evidence);
  return {
    organization: string(r.organization),
    target: string(r.target),
    status:
      evidence && (r.status === 'assessed' || r.status === 'partial') ? r.status : 'not-assessed',
    evidence,
    measures: list(r.measures),
    limitations: list(r.limitations),
    environments: list(r.environments),
    contact: {
      name: string(contact.name),
      email: string(contact.email),
      phone: string(contact.phone),
    },
    physical: list(r.physical),
    updated: date(r.updated),
  };
}
export function validateConfig(value: unknown): Config {
  const r = record(value),
    statements = record(r.statements);
  let accent = DEFAULT_ACCENT;
  try {
    if (record(r.theme).accent !== undefined) accent = normalizeColor(record(r.theme).accent);
  } catch {
    throw new Error('Invalid widget accent.');
  }
  return {
    siteId:
      typeof r.siteId === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(r.siteId) ? r.siteId : 'local',
    language: r.language === 'he' || r.language === 'en' ? r.language : 'auto',
    defaultLanguage: r.defaultLanguage === 'en' ? 'en' : 'he',
    statementUrl: statementURL(r.statementUrl),
    placement: r.placement === 'left' ? 'left' : 'right',
    offset:
      typeof r.offset === 'number' && Number.isFinite(r.offset)
        ? Math.min(240, Math.max(16, r.offset))
        : 24,
    statements: { en: statement(statements.en), he: statement(statements.he) },
    theme: { accent },
  };
}
