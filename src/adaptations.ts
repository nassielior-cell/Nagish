// SPDX-License-Identifier: MPL-2.0
import { flags, type Preferences } from './types.ts';
import { ColorInversion } from './inversion.ts';
import { ContrastMedia } from './contrast-media.ts';
const blocked =
  'script,style,noscript,svg,svg *,pre,code,[data-aw-ignore],[data-aw-ignore] *,[data-aw-root],[data-aw-root] *';
interface FontSnapshot {
  hadStyle: boolean;
  value: string;
  priority: string;
  written: string;
}
/** Text scaling, paint inversion and preserved media backdrops restore only owned writes. */
export class Adaptations {
  private original = document.documentElement.getAttribute('data-aw-preferences');
  private fonts = new Map<HTMLElement, FontSnapshot>();
  private observer?: MutationObserver;
  private frame = 0;
  private pending = new Set<Element>();
  private level = 0;
  private warned = false;
  private styleOrigins = new WeakMap<HTMLElement, boolean>();
  private originalStyle = (node: HTMLElement) => {
    if (!this.styleOrigins.has(node)) this.styleOrigins.set(node, node.hasAttribute('style'));
    return this.styleOrigins.get(node)!;
  };
  private inversion = new ColorInversion(this.originalStyle, (error) => this.onError(error));
  private media = new ContrastMedia(this.originalStyle, (error) => this.onError(error));
  constructor(private onError: (error: unknown) => void) {}
  apply(p: Preferences) {
    if (!p.invert) this.inversion.stop();
    if (p.contrast || p.blackYellow) this.media.start();
    else this.media.stop();
    const tokens = flags.filter((flag) => p[flag]).join(' ');
    if (tokens) document.documentElement.setAttribute('data-aw-preferences', tokens);
    else this.restoreAttribute();
    if (p.invert) this.inversion.start();
    if (p.textSize === this.level) return;
    this.stopScaling();
    this.level = p.textSize;
    if (!this.level) return;
    this.scale([document.body]);
    this.observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.target instanceof Element && record.target.closest('[data-aw-root]')) continue;
        for (const added of record.addedNodes) {
          if (added instanceof Element) this.pending.add(added);
          else if (added.nodeType === Node.TEXT_NODE && added.parentElement)
            this.pending.add(added.parentElement);
        }
      }
      if (this.frame || (!this.pending.size && !this.fonts.size)) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        try {
          for (const [node, snapshot] of this.fonts)
            if (!node.isConnected) {
              this.restoreFont(node, snapshot);
              this.fonts.delete(node);
            }
          const roots = [...this.pending].filter(
            (node) => node.isConnected && !node.closest('[data-aw-root]'),
          );
          this.pending.clear();
          this.scale(roots);
        } catch (error) {
          this.onError(error);
        }
      });
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }
  private scale(roots: Element[]) {
    const nodes = new Set<HTMLElement>();
    for (const root of roots) {
      if (root.closest('[data-aw-ignore],[data-aw-root]')) continue;
      const collect = (node: Element) => {
        if (!(node instanceof HTMLElement) || this.fonts.has(node) || node.matches(blocked)) return;
        if (
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(node.tagName) ||
          [...node.childNodes].some(
            (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
          )
        )
          nodes.add(node);
      };
      collect(root);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (node) =>
          (node as Element).matches(blocked) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      });
      while (walker.nextNode()) collect(walker.currentNode as Element);
    }
    // New children may inherit an already-scaled ancestor. Temporarily restore only those
    // owned ancestors before the batched reads, then reinstate their scaling before paint.
    const ancestors = new Map<HTMLElement, FontSnapshot>();
    for (const node of nodes) {
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        const snapshot = this.fonts.get(parent);
        if (
          snapshot &&
          parent.style.getPropertyValue('font-size') === snapshot.written &&
          parent.style.getPropertyPriority('font-size') === 'important'
        )
          ancestors.set(parent, snapshot);
      }
    }
    for (const [node, snapshot] of ancestors) this.restoreFont(node, snapshot);
    // Read all computed fonts before writing: nested text never compounds its parent's scaling.
    const reads = [...nodes]
      .slice(0, Math.max(0, 5000 - this.fonts.size))
      .map((node) => ({ node, size: Number.parseFloat(getComputedStyle(node).fontSize) }));
    for (const [node, snapshot] of ancestors)
      node.style.setProperty('font-size', snapshot.written, 'important');
    if (reads.length < nodes.size && !this.warned) {
      this.warned = true;
      console.warn(
        '[Accessibility preferences] Text scaling is limited to 5000 text elements. Use browser zoom for complete magnification.',
      );
    }
    for (const { node, size } of reads) {
      if (!Number.isFinite(size)) continue;
      const snapshot: FontSnapshot = {
        hadStyle: this.originalStyle(node),
        value: node.style.getPropertyValue('font-size'),
        priority: node.style.getPropertyPriority('font-size'),
        written: `${size * (1 + this.level * 0.125)}px`,
      };
      node.style.setProperty('font-size', snapshot.written, 'important');
      // CSSOM normalizes decimal precision; compare against the actual serialized value.
      snapshot.written = node.style.getPropertyValue('font-size');
      this.fonts.set(node, snapshot);
    }
  }
  private restoreFont(node: HTMLElement, snapshot: FontSnapshot) {
    // A host application may have changed its inline font while a preference was active.
    if (
      node.style.getPropertyValue('font-size') === snapshot.written &&
      node.style.getPropertyPriority('font-size') === 'important'
    ) {
      if (snapshot.value) node.style.setProperty('font-size', snapshot.value, snapshot.priority);
      else node.style.removeProperty('font-size');
      if (!node.getAttribute('style') && !snapshot.hadStyle) node.removeAttribute('style');
    }
  }
  private stopScaling() {
    this.observer?.disconnect();
    this.observer = undefined;
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pending.clear();
    for (const [node, snapshot] of this.fonts) this.restoreFont(node, snapshot);
    this.fonts.clear();
    this.level = 0;
  }
  private restoreAttribute() {
    if (this.original === null) document.documentElement.removeAttribute('data-aw-preferences');
    else document.documentElement.setAttribute('data-aw-preferences', this.original);
  }
  destroy() {
    this.stopScaling();
    this.inversion.stop();
    this.media.stop();
    this.styleOrigins = new WeakMap();
    this.restoreAttribute();
  }
}
