// SPDX-License-Identifier: MPL-2.0
import type { Instance, LoaderAPI } from './types.ts';
import { validateConfig } from './config.ts';
declare const __AW_RELEASE__: { base: string; integrity: string };
(() => {
  if (window.AccessibilityWidget) return;
  const script = document.currentScript as HTMLScriptElement | null;
  if (!script?.src) return;
  const assets = new URL(__AW_RELEASE__.base, script.src).href;
  const nonce = script.nonce;
  const local = {
    language: script.dataset.awLanguage,
    defaultLanguage: script.dataset.awDefaultLanguage,
    placement: script.dataset.awPosition,
    offset: script.dataset.awOffset === undefined ? undefined : Number(script.dataset.awOffset),
    theme: { accent: script.dataset.awColor },
    statementUrl: script.dataset.awStatementUrl,
  };
  let instance: Instance | undefined,
    epoch = 0,
    pending: HTMLScriptElement | undefined,
    cancel: (() => void) | undefined;
  const api: LoaderAPI = {
    status: 'idle',
    ready: Promise.resolve(),
    init() {
      if (api.status === 'loading' || api.status === 'ready') return api.ready;
      api.ready = initialize();
      return api.ready;
    },
    async refresh() {
      api.destroy();
      await api.init();
    },
    open() {
      instance?.open();
    },
    close() {
      instance?.close();
    },
    destroy() {
      epoch++;
      cancel?.();
      pending?.remove();
      pending = undefined;
      instance?.destroy();
      instance = undefined;
      api.status = 'idle';
    },
  };
  async function initialize() {
    const current = ++epoch;
    api.status = 'loading';
    try {
      const config = validateConfig(local);
      if (!document.body)
        await new Promise<void>((resolve) =>
          document.addEventListener('DOMContentLoaded', () => resolve(), { once: true }),
        );
      if (current !== epoch) return;
      if (!window.__AW_RUNTIME__)
        await new Promise<void>((resolve, reject) => {
          const asset = document.createElement('script');
          pending = asset;
          const finish = (error?: Error) => {
            clearTimeout(timer);
            asset.onload = null;
            asset.onerror = null;
            cancel = undefined;
            if (error) reject(error);
            else resolve();
          };
          const timer = setTimeout(() => {
            asset.remove();
            finish(new Error('Widget asset timed out.'));
          }, 15000);
          cancel = () => finish(new Error('Widget load cancelled.'));
          asset.src = assets + 'widget.js';
          asset.integrity = __AW_RELEASE__.integrity;
          asset.crossOrigin = 'anonymous';
          asset.referrerPolicy = 'no-referrer';
          asset.async = true;
          if (nonce) asset.nonce = nonce;
          asset.onload = () => finish();
          asset.onerror = () => finish(new Error('Widget asset failed to load.'));
          document.head.append(asset);
        });
      if (current !== epoch) return;
      if (!window.__AW_RUNTIME__) throw new Error('Runtime unavailable.');
      instance = window.__AW_RUNTIME__.mount(config, assets, nonce);
      await instance.ready;
      if (current === epoch) api.status = 'ready';
    } catch (error) {
      if (current !== epoch) return;
      instance?.destroy();
      instance = undefined;
      api.status = 'failed';
      console.error(
        '[Accessibility preferences] Loader failed; host remains available.',
        error instanceof Error ? error.message : 'Unexpected error',
      );
    } finally {
      if (current === epoch) {
        pending?.remove();
        pending = undefined;
        cancel = undefined;
      }
    }
  }
  window.AccessibilityWidget = api;
  window.addEventListener('aw:error', () => {
    instance = undefined;
    api.status = 'failed';
  });
  void api.init();
})();
