// SPDX-License-Identifier: MPL-2.0
/* eslint-disable no-control-regex -- Deliberate rejection of URL control characters. */
/** Relative paths stay on the host site; external statements must use HTTPS. */
export function statementURL(value: unknown): string | undefined {
  if (value === undefined || value === '') return;
  if (
    typeof value !== 'string' ||
    value.length > 2048 ||
    /[\s\\<>"'\u0000-\u001f\u007f]/u.test(value)
  )
    throw new Error('Use a same-site path starting with / or a complete HTTPS address.');
  let decoded = value;
  for (let depth = 0; depth < 8; depth++) {
    const next = decodeURIComponent(decoded);
    if (/[\\<>"'\u0000-\u001f\u007f]/u.test(next) || next.startsWith('//'))
      throw new Error('Unsafe statement address.');
    if (next === decoded || !/%[0-9a-f]{2}/i.test(next)) break;
    decoded = next;
    if (depth === 7) throw new Error('Over-encoded statement address.');
  }
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  if (!/^https:\/\//i.test(value)) throw new Error('Use a complete HTTPS address.');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw new Error('Statement address must use HTTPS without credentials.');
  if (
    /^(?:example\.(?:com|org|net)|localhost)$|\.(?:example|invalid|test|localhost)$/i.test(
      url.hostname,
    ) ||
    /(?:^|\.)example\.(?:com|org|net)$/i.test(url.hostname)
  )
    throw new Error('Replace the placeholder with your actual statement address.');
  return url.href;
}
