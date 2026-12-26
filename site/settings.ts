// SPDX-License-Identifier: MPL-2.0
export function publicSettings(value: unknown): { accessibilityContactEmail: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Public settings must be an object.');
  const email = Reflect.get(value, 'accessibilityContactEmail');
  if (typeof email !== 'string') throw new Error('Public contact email must be a string.');
  const normalized = email.trim();
  if (normalized === '') return { accessibilityContactEmail: '' };
  const [local, domain] = normalized.split('@');
  if (
    normalized.length > 254 ||
    !local ||
    local.length > 64 ||
    local.endsWith('.') ||
    local.includes('..') ||
    !domain ||
    domain.split('.').some((label) => label.length > 63) ||
    !/^[a-z0-9][a-z0-9._+-]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
      normalized,
    ) ||
    /@(?:.*\.)?example\.(?:com|net|org)$|\.(?:invalid|test|example)$/i.test(normalized)
  )
    throw new Error('Configure a real public email address, or leave the setting empty.');
  return { accessibilityContactEmail: normalized };
}
