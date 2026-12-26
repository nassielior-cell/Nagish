// SPDX-License-Identifier: MPL-2.0
import {
  snippet,
  statementHTML,
  draftProblems,
  validateDraft,
  type Draft,
  escapeHTML,
} from './model.ts';
import { normalizeColor, deriveTheme } from '../src/theme.ts';
import { statementURL } from '../src/url.ts';
import type { Language } from '../src/types.ts';
import type { integrationFile, Framework } from './integration.ts';
// Static page bundles omit controllers that the current page cannot use.
declare const __AW_GENERATOR__: boolean;
declare const __AW_STATEMENT__: boolean;
declare const __AW_PUBLIC_ORIGIN__: string;
const he = document.documentElement.lang === 'he';
const t = (en: string, hebrew: string) => (he ? hebrew : en);
const control = (id: string) =>
  document.getElementById(id) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const text = (id: string, value: string) => {
  const node = document.getElementById(id);
  if (node) node.textContent = value;
};
const publicLanguage = document.getElementById('public-language') as HTMLAnchorElement;
publicLanguage?.addEventListener('click', () => {
  try {
    localStorage.setItem('aw:public-language:v1', he ? 'en' : 'he');
  } catch {
    /* Language link works without storage. */
  }
});
async function copy(id: string, status = 'copy-status') {
  const field = control(id) as HTMLTextAreaElement;
  try {
    await navigator.clipboard.writeText(field.value);
    text(
      status,
      id === 'statement-code'
        ? t(
            'Copied draft. Review the facts and proposed commitment before publication.',
            'הטיוטה הועתקה. בודקים את העובדות ואת נוסח ההתחייבות המוצע לפני פרסום.',
          )
        : id === 'integration-code'
          ? t(
              'Complete file copied. Save as NagishWidget.jsx.',
              'הקובץ המלא הועתק. שומרים בשם NagishWidget.jsx.',
            )
          : t('Copied. Paste it into your website.', 'הועתק. אפשר להדביק באתר שלכם.'),
    );
  } catch {
    const details = field.closest('details');
    if (details) details.open = true;
    field.focus();
    field.select();
    text(
      status,
      t(
        'Select and copy this code using your keyboard or device menu.',
        'הקוד נבחר. מעתיקים באמצעות המקלדת או תפריט המכשיר.',
      ),
    );
  }
}
const widgetForm = document.getElementById('widget-form');
if (__AW_GENERATOR__ && widgetForm) {
  const installationOrigin =
    location.protocol === 'https:' ? __AW_PUBLIC_ORIGIN__ : location.origin;
  const frame = document.getElementById('preview') as HTMLIFrameElement;
  const platform = control('platform');
  let generateFile: typeof integrationFile | undefined;
  let loadingFile = false;
  let fileUnavailable = false;
  const framework = () => ['react', 'next'].includes(platform.value);
  const fileButtons = ['copy-integration', 'download-integration'].map(
    (id) => document.getElementById(id) as HTMLButtonElement,
  );
  const updateFile = (ready: boolean) => {
    control('integration-code').value =
      ready && framework() && generateFile
        ? generateFile(draft, installationOrigin, platform.value as Framework)
        : '';
    for (const button of fileButtons) button.disabled = !ready || !generateFile;
    document.getElementById('framework-requirements')!.hidden = ready;
    text(
      'framework-status',
      fileUnavailable
        ? t(
            'The file generator could not load. Reload this page to retry.',
            'מחולל הקובץ לא נטען. טוענים מחדש את העמוד כדי לנסות שוב.',
          )
        : '',
    );
  };
  let desiredOpen = false;
  let draft: Draft = {
    language: 'auto',
    defaultLanguage: 'he',
    color: '#67d4ed',
    position: 'left',
    offset: 24,
    statementUrl: '',
  };
  control('preview-language').value = he ? 'he' : 'en';
  const send = (action: string) =>
    frame.contentWindow?.postMessage(
      {
        kind: 'aw-preview',
        action,
        draft,
        pageLanguage: control('preview-language').value,
        panelOpen: desiredOpen,
      },
      location.origin,
    );
  const update = () => {
    let valid = true;
    const choice = (document.querySelector<HTMLInputElement>(
      'input[name="statement-choice"]:checked',
    )?.value ?? '') as Draft['statementChoice'];
    const acknowledged = (control('statement-acknowledgement') as HTMLInputElement).checked;
    document.getElementById('statement-existing-fields')!.hidden = choice !== 'existing';
    document.getElementById('statement-none-fields')!.hidden = choice !== 'none';
    control('statement-url').disabled = choice !== 'existing';
    control('statement-acknowledgement').disabled = choice !== 'none';
    const color = control('color-hex').value;
    try {
      normalizeColor(color);
      text('color-error', '');
      control('color-hex').removeAttribute('aria-invalid');
    } catch {
      valid = false;
      control('color-hex').setAttribute('aria-invalid', 'true');
      text(
        'color-error',
        t('Enter # followed by six hexadecimal digits.', 'מזינים # ואחריו שש ספרות הקסדצימליות.'),
      );
    }
    try {
      if (choice === 'existing' && !statementURL(control('statement-url').value))
        throw new Error('Missing statement URL');
      text('url-error', '');
      control('statement-url').removeAttribute('aria-invalid');
    } catch {
      valid = false;
      control('statement-url').setAttribute('aria-invalid', 'true');
      text(
        'url-error',
        t(
          'Use an HTTPS statement URL or a path starting with /. See the platform guide.',
          'יש להזין כתובת HTTPS של ההצהרה או נתיב שמתחיל ב־/. ראו הוראות הפלטפורמה.',
        ),
      );
    }
    const decisionValid = choice === 'existing' || (choice === 'none' && acknowledged);
    text(
      'statement-decision-status',
      choice === 'none' && !acknowledged
        ? t(
            'Acknowledge this choice to create installation code.',
            'מאשרים את הבחירה כדי ליצור קוד התקנה.',
          )
        : !choice
          ? t(
              'Choose how your widget handles the accessibility statement.',
              'בוחרים כיצד הכלי יטפל בהצהרת הנגישות.',
            )
          : '',
    );
    const copyButton = document.getElementById('copy-code') as HTMLButtonElement;
    copyButton.disabled = !valid || !decisionValid;
    if (!valid) {
      updateFile(false);
      control('installation-code').value = '';
      text(
        'copy-status',
        t(
          'Correct the highlighted field to generate code.',
          'מתקנים את השדה המסומן כדי ליצור קוד.',
        ),
      );
      draft = { ...draft, statementUrl: '' };
      send('configure');
      return false;
    }
    draft = validateDraft({
      language: control('widget-language').value as Draft['language'],
      defaultLanguage: control('default-language').value as Language,
      color,
      position: control('position').value as Draft['position'],
      offset: Number(control('offset').value),
      statementUrl: choice === 'existing' ? control('statement-url').value : '',
      statementChoice: choice,
      statementAcknowledged: acknowledged,
    });
    control('color-picker').value = draft.color;
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-color]'))
      button.setAttribute('aria-pressed', String(button.dataset.color === draft.color));
    const tokens = deriveTheme(draft.color);
    text(
      'color-note',
      tokens.ink !== draft.color
        ? t(
            'Your color is kept. Text, borders and focus use a deeper shade for clear contrast.',
            'הצבע שלכם נשמר. הטקסט, המסגרות והמיקוד משתמשים בגוון עמוק יותר לניגודיות ברורה.',
          )
        : t(
            'Your color has clear contrast. Safe text and focus colors are added automatically.',
            'לצבע שלכם יש ניגודיות ברורה. צבעי טקסט ומיקוד בטוחים מתווספים אוטומטית.',
          ),
    );
    control('installation-code').value = decisionValid ? snippet(draft, installationOrigin) : '';
    updateFile(decisionValid);
    text('copy-status', '');
    send('configure');
    return decisionValid;
  };
  widgetForm.addEventListener('submit', (event) => event.preventDefault());
  widgetForm.addEventListener('input', (event) => {
    if (event.target === control('color-picker'))
      control('color-hex').value = control('color-picker').value;
    update();
  });
  for (const swatch of document.querySelectorAll<HTMLButtonElement>('[data-color]'))
    swatch.addEventListener('click', () => {
      control('color-hex').value = swatch.dataset.color!;
      update();
    });
  document.getElementById('copy-code')!.addEventListener('click', () => {
    if (update()) void copy('installation-code');
  });
  const showPlatform = () => {
    for (const panel of document.querySelectorAll<HTMLElement>('[data-platform]'))
      panel.hidden = panel.dataset.platform !== platform.value;
    document.getElementById('framework-file')!.hidden = !framework();
    update();
    if (framework() && !generateFile && !loadingFile) {
      loadingFile = true;
      const moduleURL = '/assets/integration.js';
      void import(moduleURL)
        .then((module) => {
          generateFile = module.integrationFile;
          update();
        })
        .catch(() => {
          loadingFile = false;
          fileUnavailable = true;
          update();
        });
    }
  };
  platform.addEventListener('change', showPlatform);
  const requested = new URLSearchParams(location.search).get('platform');
  if (
    requested &&
    Array.from((platform as HTMLSelectElement).options).some((o) => o.value === requested)
  )
    platform.value = requested;
  document.getElementById('copy-integration')!.addEventListener('click', () => {
    if (update() && framework()) void copy('integration-code', 'framework-status');
  });
  document.getElementById('download-integration')!.addEventListener('click', () => {
    if (!update() || !framework()) return;
    const url = URL.createObjectURL(
      new Blob([control('integration-code').value], { type: 'text/javascript;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'NagishWidget.jsx';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    text('framework-status', t('Complete file downloaded.', 'הקובץ המלא הורד.'));
  });
  document.getElementById('open-preview')!.addEventListener('click', () => {
    desiredOpen = true;
    send('open');
  });
  document.getElementById('close-preview')!.addEventListener('click', () => {
    desiredOpen = false;
    send('close');
  });
  control('preview-size').addEventListener('change', () => {
    frame.classList.toggle('mobile-preview', control('preview-size').value === 'mobile');
  });
  control('preview-language').addEventListener('change', () => send('language'));
  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.kind === 'aw-preview-ready') send('configure');
    if (event.data?.kind === 'aw-preview-loaded') text('preview-status', '');
    if (event.data?.kind === 'aw-preview-statement')
      text(
        'preview-status',
        t(
          'On your website, this opens your statement in the same tab: ',
          'באתר שלכם, הקישור יפתח את ההצהרה באותה לשונית: ',
        ) + draft.statementUrl,
      );
    if (event.data?.kind === 'aw-preview-error')
      text(
        'preview-status',
        t(
          'The preview could not load. Reload to try again.',
          'התצוגה לא נטענה. אפשר לטעון מחדש ולנסות שוב.',
        ),
      );
  });
  frame.addEventListener('load', () => send('configure'));
  showPlatform();
}
const statementForm = document.getElementById('statement-form');
if (__AW_STATEMENT__ && statementForm) {
  const update = () => {
    const lines = (id: string) =>
      control(id)
        .value.split(/\r?\n/)
        .map((value) => value.trim())
        .filter(Boolean);
    let invalid = '';
    for (const id of [
      'organization',
      'target',
      'evidence',
      'contact-name',
      'contact-email',
      'contact-phone',
      'measures',
      'limitations',
      'environments',
      'physical',
    ]) {
      const field = control(id);
      const items = ['measures', 'limitations', 'environments', 'physical'].includes(id)
        ? lines(id)
        : null;
      const bad = items
        ? items.length > 20 || items.some((item) => item.length > 1000)
        : field.value.length > 500;
      field.toggleAttribute('aria-invalid', bad);
      if (bad) {
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute(
          'aria-describedby',
          `${document.getElementById(id + '-help') ? id + '-help ' : ''}statement-error`,
        );
        invalid ||= id;
      } else
        field.setAttribute(
          'aria-describedby',
          document.getElementById(id + '-help') ? id + '-help' : '',
        );
    }
    const details = {
      organization: control('organization').value,
      contact: {
        name: control('contact-name').value,
        email: control('contact-email').value,
        phone: control('contact-phone').value,
      },
    };
    const problems = draftProblems(details);
    const copyButton = document.getElementById('copy-statement') as HTMLButtonElement;
    copyButton.disabled = Boolean(invalid) || problems.length > 0;
    text(
      'statement-completeness',
      problems.length
        ? t('Draft incomplete: ', 'הטיוטה אינה שלמה: ') +
            problems
              .map(
                (problem) =>
                  ({
                    organization: t(
                      'add the website or organization name',
                      'מוסיפים את שם האתר או הארגון',
                    ),
                    'contact-email': t(
                      'correct the owner contact email',
                      'מתקנים את כתובת הדוא״ל של בעלי האתר',
                    ),
                    'contact-phone': t(
                      'correct the owner contact phone',
                      'מתקנים את מספר הטלפון של בעלי האתר',
                    ),
                    contact: t(
                      'add a valid owner email or phone for accessibility feedback',
                      'מוסיפים דוא״ל או טלפון תקין של בעלי האתר לפניות בנושא נגישות',
                    ),
                  })[problem],
              )
              .join('; ')
        : t(
            'Draft ready for owner review. Verify the facts, wording and applicable requirements before publication.',
            'הטיוטה מוכנה לבדיקת בעלי האתר. מאמתים את העובדות, הנוסח והדרישות החלות לפני פרסום.',
          ),
    );
    if (invalid) {
      const label = statementForm.querySelector(`label[for="${invalid}"]`)?.textContent ?? '';
      text(
        'statement-error',
        label +
          ': ' +
          t(
            'Use up to 500 characters for a detail, or up to 20 list items with 1,000 characters each.',
            'משתמשים בעד 500 תווים לפרט, או בעד 20 פריטים ברשימה עם 1,000 תווים לכל פריט.',
          ),
      );
      control('statement-code').value = '';
      previewStatement('');
      text('copy-status', '');
      return;
    }
    text('statement-error', '');
    for (const id of ['organization', 'contact-email', 'contact-phone']) {
      const field = control(id);
      const bad = problems.includes(id as 'organization' | 'contact-email' | 'contact-phone');
      if (bad) field.setAttribute('aria-invalid', 'true');
      field.setAttribute(
        'aria-describedby',
        `${document.getElementById(id + '-help') ? id + '-help ' : ''}statement-completeness`,
      );
    }
    if (problems.length) {
      control('statement-code').value = '';
      previewStatement('');
      text('copy-status', '');
      return;
    }
    const language = control('statement-language').value === 'he' ? 'he' : 'en';
    const html = statementHTML(language, {
      organization: control('organization').value,
      target: control('target').value,
      measures: lines('measures'),
      limitations: lines('limitations'),
      environments: lines('environments'),
      evidence: control('evidence').value,
      physical: lines('physical'),
      contact: {
        name: control('contact-name').value,
        email: control('contact-email').value,
        phone: control('contact-phone').value,
      },
      updated: control('updated').value,
    });
    control('statement-code').value = html;
    // All supplied content is escaped in statementHTML. This frame has no scripts or navigation rights.
    previewStatement(
      `<!doctype html><html lang="${language}" dir="${language === 'he' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${location.origin}; base-uri 'none'; form-action 'none'"><title>${escapeHTML(t('Statement draft', 'טיוטת הצהרה'))}</title><link rel="stylesheet" href="/assets/statement.css"></head><body>${html}</body></html>`,
    );
    text('copy-status', '');
  };
  function previewStatement(srcdoc: string) {
    const frame = document.getElementById('statement-preview') as HTMLIFrameElement;
    // A fresh browsing context avoids stale Firefox contexts on repeated same-URL
    // sandboxed srcdoc loads. Copy only the existing security/accessibility attributes.
    const next = frame.cloneNode(false) as HTMLIFrameElement;
    next.srcdoc =
      srcdoc ||
      `<!doctype html><html lang="${he ? 'he' : 'en'}" dir="${he ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${location.origin}; base-uri 'none'; form-action 'none'"><link rel="stylesheet" href="/assets/statement.css"><title>${escapeHTML(t('Incomplete draft', 'טיוטה לא שלמה'))}</title></head><body><p>${escapeHTML(document.getElementById('statement-completeness')!.textContent ?? '')}</p></body></html>`;
    frame.replaceWith(next);
  }
  statementForm.addEventListener('submit', (event) => event.preventDefault());
  statementForm.addEventListener('input', update);
  document
    .getElementById('copy-statement')!
    .addEventListener('click', () => void copy('statement-code'));
  update();
}
