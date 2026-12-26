// SPDX-License-Identifier: MPL-2.0
const attribute = 'data-aw-paint';
const variable = '--aw-media-backdrop';
const transparent = /^(transparent|rgba\(0, 0, 0, 0\))$/;
const excluded =
  'head,script,style,noscript,svg,svg *,iframe,object,embed,[data-aw-ignore],[data-aw-ignore] *,[data-aw-root],[data-aw-root] *';
/** Only positively identified gradient-only layers are suppressible. Unknown images are retained. */
export function backgroundKind(value: string): 'plain' | 'gradient' | 'media' {
  if (value === 'none') return 'plain';
  // Computed CSS serializes gradient functions with balanced parentheses. Remove their contents
  // from the inside out; URL/image-set/paint/unknown functions never match this allowlist.
  let rest = value;
  while (/\([^()]*\)/.test(rest)) rest = rest.replace(/\([^()]*\)/g, '');
  return /^(?:(?:repeating-)?(?:linear|radial|conic)-gradient|none)(?:\s*,\s*(?:(?:repeating-)?(?:linear|radial|conic)-gradient|none))*$/.test(
    rest,
  )
    ? 'gradient'
    : 'media';
}
interface Snapshot {
  value: string | null;
  backdrop: string;
  priority: string;
  written: string;
  paint: string;
  style: string | null;
}
/** Preserve paint sources, not guessed image semantics. No content nodes or event handlers change. */
export class ContrastMedia {
  private snapshots = new Map<HTMLElement, Snapshot>();
  private observer?: MutationObserver;
  private frame = 0;
  private originalStyle: (node: HTMLElement) => boolean;
  private onError: (error: unknown) => void;
  constructor(originalStyle: (node: HTMLElement) => boolean, onError: (error: unknown) => void) {
    this.originalStyle = originalStyle;
    this.onError = onError;
  }
  private classify() {
    const html = document.documentElement,
      tokens = html.getAttribute('data-aw-preferences');
    html.removeAttribute('data-aw-preferences');
    try {
      // Stop traversal at the budget, and prune ignored/embedded subtrees before reading styles.
      const nodes: HTMLElement[] = [document.body];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (n) =>
          (n as Element).matches(excluded) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      });
      while (nodes.length < 5000 && walker.nextNode())
        if (walker.currentNode instanceof HTMLElement) nodes.push(walker.currentNode);
      const media = new Set<HTMLElement>();
      const reads = nodes.map((node) => {
        const css = getComputedStyle(node),
          kind = backgroundKind(css.backgroundImage);
        const before = getComputedStyle(node, '::before'),
          after = getComputedStyle(node, '::after');
        const b = backgroundKind(before.backgroundImage),
          a = backgroundKind(after.backgroundImage);
        // Existing radio swatches are visual choice content, including solid colors.
        // Use the author's swatch hook and native label/control association; infer no image meaning.
        const label = node.matches('.swatch,.color-swatch,[data-swatch]')
            ? node.closest('label')
            : null,
          control = label?.control,
          choice =
            (control instanceof HTMLInputElement && control.type === 'radio') ||
            node.matches('[role="radio"][aria-label]');
        if (
          choice ||
          kind === 'media' ||
          b === 'media' ||
          a === 'media' ||
          /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(node.tagName)
        )
          media.add(node);
        if (
          /^(IMG|VIDEO|CANVAS|PICTURE)$/.test(node.tagName) &&
          node.parentElement &&
          !/^(BODY|MAIN)$/.test(node.parentElement.tagName) &&
          !node.parentElement.matches(excluded)
        )
          media.add(node.parentElement);
        return {
          node,
          choice,
          kind,
          b,
          a,
          beforeColor: before.backgroundColor,
          afterColor: after.backgroundColor,
          color: css.backgroundColor,
          text: [...node.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
          ),
        };
      });
      const colors = new Map(reads.map((r) => [r.node, r.color]));
      // Themes often put transparent siblings above a positioned media layer. Protect the
      // enclosing media footprint too; stop before a larger card/page/text layout region.
      for (const node of [...media]) {
        const box = node.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        for (
          let p = node.parentElement;
          p &&
          colors.has(p) &&
          !/^(BODY|MAIN)$/.test(p.tagName) &&
          (['x', 'y', 'width', 'height'] as const).every(
            (key) => Math.abs(p!.getBoundingClientRect()[key] - box[key]) <= 2,
          );
          p = p.parentElement
        )
          media.add(p);
      }
      for (const { node, choice, kind, b, a, beforeColor, afterColor, color, text } of reads) {
        let parent = node.parentElement;
        while (parent && !media.has(parent)) parent = parent.parentElement;
        const carrier = media.has(node);
        const surface =
          !carrier && (!parent || text || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(node.tagName));
        const paint = [
          carrier ? 'media' : surface ? 'surface' : '',
          !choice && kind === 'gradient' ? 'gradient' : '',
          !choice && b === 'gradient' ? 'before-gradient' : '',
          !choice && a === 'gradient' ? 'after-gradient' : '',
          surface && b !== 'media' && !transparent.test(beforeColor) ? 'before-surface' : '',
          surface && a !== 'media' && !transparent.test(afterColor) ? 'after-surface' : '',
        ]
          .filter(Boolean)
          .join(' ');
        let backdrop = color;
        if (carrier && transparent.test(color) && !parent) {
          for (let p = node.parentElement; p; p = p.parentElement) {
            if (media.has(p)) break;
            const c = colors.get(p) ?? getComputedStyle(p).backgroundColor;
            if (!transparent.test(c)) {
              backdrop = c;
              break;
            }
            if (p === html) backdrop = 'rgb(255, 255, 255)';
          }
        }
        let snapshot = this.snapshots.get(node);
        if (!snapshot) {
          this.originalStyle(node);
          snapshot = {
            value: node.getAttribute(attribute),
            backdrop: node.style.getPropertyValue(variable),
            priority: node.style.getPropertyPriority(variable),
            written: '',
            paint: '',
            style: null,
          };
          this.snapshots.set(node, snapshot);
        }
        if (node.getAttribute(attribute) !== paint) node.setAttribute(attribute, paint);
        snapshot.paint = paint;
        if (carrier && node.style.getPropertyValue(variable) !== backdrop)
          node.style.setProperty(variable, backdrop);
        if (carrier) snapshot.written = node.style.getPropertyValue(variable);
        snapshot.style = node.getAttribute('style');
      }
      const eligible = new Set(nodes);
      for (const [node, snapshot] of this.snapshots)
        if (!eligible.has(node)) {
          this.restore(node, snapshot);
          this.snapshots.delete(node);
        }
    } finally {
      if (tokens === null) html.removeAttribute('data-aw-preferences');
      else html.setAttribute('data-aw-preferences', tokens);
    }
  }
  private restore(node: HTMLElement, s: Snapshot) {
    if (node.getAttribute(attribute) === s.paint) {
      if (s.value === null) node.removeAttribute(attribute);
      else node.setAttribute(attribute, s.value);
    }
    if (s.written && node.style.getPropertyValue(variable) === s.written) {
      if (s.backdrop) node.style.setProperty(variable, s.backdrop, s.priority);
      else node.style.removeProperty(variable);
    }
    if (!node.getAttribute('style') && !this.originalStyle(node)) node.removeAttribute('style');
  }
  start() {
    if (this.observer) return;
    this.classify();
    this.observer = new MutationObserver((records) => {
      if (
        this.frame ||
        !records.some(
          (r) =>
            r.target instanceof HTMLElement &&
            !r.target.closest('[data-aw-root]') &&
            (r.attributeName === 'data-aw-ignore' || !r.target.closest('[data-aw-ignore]')) &&
            (r.attributeName !== 'style' ||
              this.snapshots.get(r.target)?.style !== r.target.getAttribute('style')),
        )
      )
        return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        try {
          this.classify();
        } catch (e) {
          this.onError(e);
        }
      });
    });
    this.observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'data-aw-ignore', 'role', 'aria-label', 'aria-checked'],
    });
  }
  stop() {
    this.observer?.disconnect();
    this.observer = undefined;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    for (const [node, snapshot] of this.snapshots) this.restore(node, snapshot);
    this.snapshots.clear();
  }
}
