// SPDX-License-Identifier: MPL-2.0
import { validateDraft } from './model.ts';
import type { Instance } from '../src/types.ts';
declare const __AW_ASSETS__: string;
let instance: Instance | undefined,
  epoch = 0,
  isOpen = false;
const signal = (kind: string) => parent.postMessage({ kind }, location.origin);
async function openWhenReady() {
  const current = instance;
  if (!current) return;
  try {
    await current.ready;
    // A rapid configuration change may replace this mount while its CSS loads.
    // Show the panel only after the matching launcher has entered the top layer.
    if (current === instance && isOpen) current.open();
  } catch {
    // Configure reports a failure only for the latest mount.
  }
}
async function configure(draft: unknown) {
  const current = ++epoch;
  try {
    const d = validateDraft(draft as Parameters<typeof validateDraft>[0]);
    instance?.destroy();
    instance = window.__AW_RUNTIME__!.mount(
      {
        language: d.language,
        defaultLanguage: d.defaultLanguage,
        theme: { accent: d.color },
        placement: d.position,
        offset: d.offset,
        statementUrl: d.statementUrl,
      },
      new URL(__AW_ASSETS__, location.href).href,
      '',
      { preview: true },
    );
    await instance.ready;
    if (current === epoch) {
      if (isOpen) instance.open();
      signal('aw-preview-loaded');
    }
  } catch {
    // A newer configuration intentionally destroys the previous pending mount.
    if (current === epoch) signal('aw-preview-error');
  }
}
window.addEventListener('message', (event) => {
  if (
    event.origin !== location.origin ||
    event.source !== parent ||
    event.data?.kind !== 'aw-preview'
  )
    return;
  const { action, draft, pageLanguage, panelOpen } = event.data;
  if (typeof panelOpen === 'boolean') isOpen = panelOpen;
  if (pageLanguage === 'he' || pageLanguage === 'en') {
    document.documentElement.lang = pageLanguage;
    document.documentElement.dir = pageLanguage === 'he' ? 'rtl' : 'ltr';
    document.getElementById('preview-heading')!.textContent =
      pageLanguage === 'he' ? 'מקום לקרוא. מקום להיות.' : 'A place to read. A place to be.';
    document.getElementById('preview-text')!.textContent =
      pageLanguage === 'he'
        ? 'זהו עמוד לדוגמה. נסו את הכפתור הצף ואת העדפות הקריאה.'
        : 'This is a sample page. Try the floating button and reading preferences.';
    document
      .querySelector('main')!
      .setAttribute('aria-label', pageLanguage === 'he' ? 'אתר לדוגמה' : 'Preview website');
    document
      .querySelector('header')!
      .setAttribute(
        'aria-label',
        pageLanguage === 'he' ? 'כותרת האתר לדוגמה' : 'Preview site header',
      );
    document.getElementById('more-heading')!.textContent =
      pageLanguage === 'he' ? 'פשטות עם מחשבה.' : 'Thoughtfully simple.';
    document.getElementById('more-text')!.textContent =
      pageLanguage === 'he'
        ? 'דברים פשוטים, עם קצת יותר מקום.'
        : 'Simple things, with a little more room.';
    document.getElementById('preview-tag')!.textContent =
      pageLanguage === 'he' ? 'האתר שלכם' : 'YOUR WEBSITE';
    document.getElementById('preview-link')!.textContent =
      pageLanguage === 'he' ? 'לגלות עוד' : 'Explore more';
  }
  if (action === 'configure') void configure(draft);
  if (action === 'open') {
    isOpen = true;
    void openWhenReady();
  }
  if (action === 'close') {
    isOpen = false;
    instance?.close();
  }
});
signal('aw-preview-ready');

window.addEventListener('aw:preview-statement', () => signal('aw-preview-statement'));
