// SPDX-License-Identifier: MPL-2.0
import { strings } from './i18n.ts';
import type { Language, Statement } from './types.ts';
export function statementSections(language: Language, data?: Statement) {
  const t = strings(language);
  return [
    { title: t.organization, values: data?.organization ? [data.organization] : [] },
    { title: t.target, values: data?.target ? [data.target] : [] },
    {
      title: t.assessment,
      values: [
        data?.status === 'assessed'
          ? t.assessed
          : data?.status === 'partial'
            ? t.partial
            : t.notAssessed,
      ],
    },
    ...(data?.evidence ? [{ title: t.evidence, values: [data.evidence] }] : []),
    { title: t.measures, values: data?.measures ?? [] },
    { title: t.limitations, values: data?.limitations ?? [] },
    { title: t.environments, values: data?.environments ?? [] },
    {
      title: t.contact,
      values: data
        ? [data.contact.name, data.contact.email, data.contact.phone].filter(Boolean)
        : [],
    },
    { title: t.physical, values: data?.physical ?? [] },
    { title: t.date, values: data?.updated ? [data.updated] : [] },
  ];
}
