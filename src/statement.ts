// SPDX-License-Identifier: MPL-2.0
// Developer/test utility only. The public widget never imports or displays this renderer.
import { el } from './dom.ts';
import { strings } from './i18n.ts';
import { statementSections } from './statement-data.ts';
import type { Language, Statement } from './types.ts';
export function renderStatement(language: Language, data?: Statement) {
  const t = strings(language),
    article = el('article', '', 'statement');
  article.append(el('h3', t.statement), el('p', t.statementNote, 'notice'));
  for (const { title, values } of statementSections(language, data)) {
    const section = el('section');
    section.append(el('h4', title));
    if (values.length) {
      const list = el('ul');
      for (const value of values) list.append(el('li', value));
      section.append(list);
    } else section.append(el('p', t.unavailable));
    article.append(section);
  }
  return article;
}
