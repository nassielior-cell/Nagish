// SPDX-License-Identifier: MPL-2.0
import { resolveLanguage, languageStore } from './language.ts';
import { validateConfig } from './config.ts';
import { Adaptations } from './adaptations.ts';
import { button, el, stylesheet } from './dom.ts';
import { strings } from './i18n.ts';
import { defaults, preferenceStore, togglePreference } from './preferences.ts';
import { type Flag, type Instance } from './types.ts';
import { applyTheme, deriveTheme } from './theme.ts';

export function mount(
  raw: unknown,
  assets: string,
  nonce: string,
  options: { preview?: boolean } = {},
): Instance {
  const config = validateConfig(raw),
    store = preferenceStore(config.siteId, !options.preview),
    languages = languageStore(!options.preview);
  let manualLanguage = languages.read();
  let language = resolveLanguage(
      config.language,
      config.defaultLanguage,
      document.documentElement.lang,
      manualLanguage,
    ),
    prefs = store.read(),
    dead = false;
  const host = el('div');
  applyTheme(host, deriveTheme(config.theme.accent));
  host.setAttribute('data-aw-root', '');
  host.dataset.side = config.placement;
  const shadow = host.attachShadow({ mode: 'open' });
  const uiCSS = stylesheet(`${assets}ui.css`, nonce),
    hostCSS = stylesheet(`${assets}adaptations.css`, nonce);
  const launcher = button('', () => guard(() => open(true)), 'launcher');
  const launcherPopover = typeof launcher.showPopover === 'function';
  if (launcherPopover) launcher.setAttribute('popover', 'manual');
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');
  const panel = el('div', '', 'panel');
  panel.id = 'aw-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'aw-title');
  if (typeof panel.showPopover === 'function') panel.setAttribute('popover', 'manual');
  panel.tabIndex = -1;
  launcher.setAttribute('aria-controls', panel.id);
  // Original simple human figure; no third-party icon assets.
  const figure = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  figure.setAttribute('viewBox', '0 0 28 28');
  figure.setAttribute('aria-hidden', 'true');
  const circle = document.createElementNS(figure.namespaceURI, 'circle');
  circle.setAttribute('cx', '14');
  circle.setAttribute('cy', '5');
  circle.setAttribute('r', '3');
  circle.setAttribute('fill', 'currentColor');
  const path = document.createElementNS(figure.namespaceURI, 'path');
  path.setAttribute('d', 'M5 11h18M14 11v7m0-1-5 8m5-8 5 8');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2.5');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('fill', 'none');
  figure.append(circle, path);
  const launcherLabel = el('span');
  launcher.append(figure, launcherLabel);
  const status = el('span', '', 'sr-only');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const controller = new AbortController();
  let focusTimer = 0;
  let tabbing = false;
  const engine = new Adaptations((error) => fail(error));
  let rejectReady: (error: Error) => void = () => undefined;
  let cssTimer = 0;
  const ready = new Promise<void>((resolve, reject) => {
    rejectReady = reject;
    let loaded = 0;
    const load = () => {
      if (dead || ++loaded < 2) return;
      clearTimeout(cssTimer);
      host.dataset.ready = '';
      host.style.removeProperty('visibility');
      try {
        if (launcherPopover) launcher.showPopover();
        resolve();
      } catch (error) {
        reject(error);
        fail(error);
      }
    };
    const error = () => {
      const failure = new Error('Widget stylesheet failed to load.');
      reject(failure);
      fail(failure);
    };
    for (const link of [uiCSS, hostCSS]) {
      link.addEventListener('load', load, { signal: controller.signal });
      link.addEventListener('error', error, { signal: controller.signal });
    }
    cssTimer = window.setTimeout(error, 10000);
  });
  // The loader observes readiness; also handle rejection after a synchronous mount failure.
  void ready.catch(() => undefined);
  const languageObserver = new MutationObserver(() =>
    guard(() => {
      const next = resolveLanguage(
        config.language,
        config.defaultLanguage,
        document.documentElement.lang,
        manualLanguage,
      );
      if (next === language) return;
      const focusIndex = [...panel.querySelectorAll('button,select')].indexOf(
        shadow.activeElement!,
      );
      language = next;
      render();
      panel.querySelectorAll<HTMLElement>('button,select')[focusIndex]?.focus();
    }),
  );
  if (config.language === 'auto')
    languageObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['lang'],
    });
  let returnFocus: HTMLElement | null = null;
  const popovers = typeof panel.showPopover === 'function';
  panel.hidden = !popovers;
  const opened = () => (popovers ? panel.matches(':popover-open') : !panel.hidden);
  function guard(action: () => void) {
    if (dead) return;
    try {
      action();
    } catch (error) {
      fail(error);
    }
  }
  function fail(error: unknown) {
    console.error(
      '[Accessibility preferences] Runtime stopped safely.',
      error instanceof Error ? error.message : 'Unexpected error',
    );
    destroy();
    window.dispatchEvent(new Event('aw:error'));
  }
  function update() {
    engine.apply(prefs);
    store.write(prefs);
    sync();
    status.textContent = strings(language).updated;
  }
  const tiles = new Map<Flag, HTMLButtonElement>();
  let decrease: HTMLButtonElement, increase: HTMLButtonElement, scale: HTMLElement;
  function sync() {
    const saved = panel.querySelector<HTMLElement>('.saved');
    if (saved)
      saved.textContent = options.preview
        ? strings(language).previewOnly
        : store.available
          ? strings(language).saved
          : strings(language).notSaved;
    for (const [flag, tile] of tiles) {
      tile.setAttribute('aria-pressed', String(prefs[flag]));
      const check = tile.querySelector('.tile-check');
      if (check) check.textContent = prefs[flag] ? '✓' : '';
    }
    if (scale) scale.textContent = `${100 + prefs.textSize * 12.5}%`;
    if (decrease) decrease.disabled = prefs.textSize <= -1;
    if (increase) increase.disabled = prefs.textSize >= 4;
  }
  function render() {
    const t = strings(language);
    host.lang = language;
    host.dir = language === 'he' ? 'rtl' : 'ltr';
    panel.lang = language;
    panel.dir = language === 'he' ? 'rtl' : 'ltr';
    launcherLabel.textContent = t.launcher;
    launcher.setAttribute('aria-label', t.launcher);
    panel.replaceChildren();
    tiles.clear();
    const header = el('div', '', 'header'),
      topline = el('div', '', 'topline');
    const closeButton = button('×', () => close(), 'close');
    closeButton.setAttribute('aria-label', t.close);
    topline.append(el('span', t.launcher, 'eyebrow'), closeButton);
    const title = el('h2', t.title);
    title.id = 'aw-title';
    header.append(title, el('p', t.subtitle, 'subtitle'));
    const langRow = el('div', '', 'language'),
      label = el('label', t.language),
      select = el('select');
    select.id = 'aw-language';
    label.htmlFor = select.id;
    for (const [value, text] of [
      ['he', 'עברית'],
      ['en', 'English'],
    ]) {
      const option = el('option', text);
      option.value = value ?? '';
      option.lang = value ?? '';
      select.append(option);
    }
    select.value = language;
    select.addEventListener('change', () =>
      guard(() => {
        language = select.value === 'he' ? 'he' : 'en';
        manualLanguage = language;
        languages.write(language);
        render();
        shadow.querySelector<HTMLSelectElement>('select')?.focus();
      }),
    );
    langRow.append(label, select);
    panel.append(topline, header, langRow);
    const body = el('div', '', 'body');
    const textCard = el('div', '', 'text-card'),
      row = el('div', '', 'text-row'),
      stepper = el('div', '', 'stepper');
    scale = el('span', '', 'scale');
    row.append(el('strong', t.textSize), scale);
    decrease = button(
      '−',
      () =>
        guard(() => {
          prefs.textSize = Math.max(-1, prefs.textSize - 1);
          update();
        }),
      '',
    );
    decrease.setAttribute('aria-label', t.decrease);
    increase = button(
      '+',
      () =>
        guard(() => {
          prefs.textSize = Math.min(4, prefs.textSize + 1);
          update();
        }),
      '',
    );
    increase.setAttribute('aria-label', t.increase);
    stepper.append(
      decrease,
      button(
        t.textReset,
        () =>
          guard(() => {
            prefs.textSize = 0;
            update();
          }),
        'text-reset',
      ),
      increase,
    );
    textCard.append(row, stepper);
    const marks: Record<Flag, string> = {
      readable: 'Aa',
      contrast: '◐',
      grayscale: '◒',
      links: '↗',
      headings: 'H',
      focus: '⊙',
      motion: 'Ⅱ',
      spacing: '↔',
      cursor: '↖',
      sepia: '◓',
      invert: '◑',
      blackYellow: '◐',
      blackCursor: '↖',
    };
    const groups: [string, Flag[]][] = [
      [t.reading, ['readable', 'spacing']],
      [t.colors, ['contrast', 'blackYellow', 'grayscale', 'sepia', 'invert']],
      [t.navigation, ['links', 'headings', 'focus']],
      [t.movement, ['motion']],
      [t.pointers, ['cursor', 'blackCursor']],
    ];
    for (const [index, [title, group]] of groups.entries()) {
      const section = el('section', '', 'preference-group'),
        heading = el('h3', title, 'section-label'),
        grid = el('div', '', 'grid');
      heading.id = `aw-group-${index}`;
      section.setAttribute('aria-labelledby', heading.id);
      section.append(heading);
      if (index === 0) section.append(textCard);
      for (const flag of group) {
        const tile = button(
          '',
          () =>
            guard(() => {
              togglePreference(prefs, flag);
              update();
            }),
          'tile',
        );
        const mark = el('span', marks[flag], 'tile-mark'),
          check = el('span', '', 'tile-check');
        mark.setAttribute('aria-hidden', 'true');
        check.setAttribute('aria-hidden', 'true');
        const help = el('span', t[`${flag}Help`], 'tile-help');
        help.id = `aw-help-${flag}`;
        tile.setAttribute('aria-label', t[flag]);
        tile.setAttribute('aria-describedby', help.id);
        tile.append(mark, check, el('span', t[flag], 'tile-label'), help);
        tiles.set(flag, tile);
        grid.append(tile);
      }
      section.append(grid);
      body.append(section);
    }
    panel.append(body);
    const footer = el('div', '', 'footer'),
      actions = el('div', '', 'footer-actions');
    actions.append(
      button(
        t.reset,
        () =>
          guard(() => {
            prefs = defaults();
            engine.apply(prefs);
            store.clear();
            languages.clear();
            manualLanguage = undefined;
            language = resolveLanguage(
              config.language,
              config.defaultLanguage,
              document.documentElement.lang,
            );
            render();
            if (!options.preview) shadow.querySelector<HTMLButtonElement>('.reset')?.focus();
            status.textContent = t.resetDone;
          }),
        'reset',
      ),
    );
    if (config.statementUrl)
      actions.append(
        button(
          t.statement,
          () =>
            guard(() => {
              if (options.preview) window.dispatchEvent(new Event('aw:preview-statement'));
              else window.location.assign(config.statementUrl!);
            }),
          'statement-link',
        ),
      );
    footer.append(el('p', t.saved, 'saved'), el('p', t.note, 'note'));
    panel.append(footer, actions);
    sync();
  }
  function open(fromLauncher = false) {
    if (dead || opened()) return;
    layout();
    returnFocus = fromLauncher
      ? launcher
      : document.activeElement instanceof HTMLElement && document.activeElement !== host
        ? document.activeElement
        : launcher;
    if (popovers) panel.showPopover();
    else panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    if (!options.preview) panel.querySelector<HTMLButtonElement>('.close')?.focus();
  }
  function close() {
    if (!opened()) return;
    const ownedFocus = shadow.activeElement !== null && panel.contains(shadow.activeElement);
    if (popovers) panel.hidePopover();
    else panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    // Closing from a pointer event must not steal focus that has already moved to the host.
    if (ownedFocus) (returnFocus?.isConnected ? returnFocus : launcher).focus();
  }
  function layout() {
    let zoom = 1;
    for (let ancestor = host.parentElement; ancestor; ancestor = ancestor.parentElement) {
      const value = Number.parseFloat(getComputedStyle(ancestor).getPropertyValue('zoom'));
      if (Number.isFinite(value) && value > 0) zoom *= value;
    }
    panel.style.maxWidth = `${Math.max(0, window.innerWidth / zoom - 24)}px`;
    panel.style.maxHeight = `${Math.max(0, window.innerHeight / zoom - config.offset - 84)}px`;
  }
  window.addEventListener('resize', () => guard(layout), { signal: controller.signal });
  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') {
        tabbing = true;
        // Firefox can cycle native popover focus within the shadow root. Let a
        // boundary Tab close the nonmodal panel, then continue native traversal.
        const controls = panel.querySelectorAll<HTMLElement>(
          'button:not(:disabled), select, a[href]',
        );
        const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
        if (shadow.activeElement === boundary) close();
      }
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    },
    { signal: controller.signal },
  );
  panel.addEventListener(
    'keyup',
    () => {
      tabbing = false;
    },
    { signal: controller.signal },
  );
  panel.addEventListener(
    'focusout',
    (event) => {
      if (options.preview) return;
      if (event.relatedTarget instanceof Node && panel.contains(event.relatedTarget)) return;
      if (!event.relatedTarget && !tabbing) return;
      clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => {
        if (!dead && opened() && (!shadow.activeElement || !panel.contains(shadow.activeElement)))
          close();
      }, 0);
    },
    { signal: controller.signal },
  );
  // Nonmodal dialog: Tab may leave normally. Close when focus moves back into the page.
  document.addEventListener(
    'focusin',
    (event) => {
      if (!options.preview && opened() && !event.composedPath().includes(host)) close();
    },
    { signal: controller.signal },
  );
  function destroy() {
    if (dead) return;
    close();
    dead = true;
    clearTimeout(focusTimer);
    clearTimeout(cssTimer);
    rejectReady(new Error('Widget unmounted before readiness.'));
    languageObserver.disconnect();
    controller.abort();
    engine.destroy();
    hostCSS.remove();
    host.remove();
  }
  try {
    render();
    host.style.setProperty('visibility', 'hidden', 'important');
    shadow.append(uiCSS, launcher, panel, status);
    document.head.append(hostCSS);
    document.documentElement.append(host);
    // Controlled CSSOM properties only, bounded and validated placement values.
    host.style.setProperty('--aw-offset', `${config.offset}px`);
    panel.style.bottom = `calc(${config.offset + 64}px + env(safe-area-inset-bottom, 0px))`;
    panel.style.maxHeight = `calc(100dvh - ${config.offset + 84}px)`;
    engine.apply(prefs);
  } catch (error) {
    destroy();
    throw error;
  }
  return { ready, open: () => guard(open), close: () => guard(close), destroy };
}
window.__AW_RUNTIME__ = { mount };
