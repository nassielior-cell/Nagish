// SPDX-License-Identifier: MPL-2.0
const properties = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
] as const;
interface Paint {
  property: string;
  value: string;
  priority: string;
  written: string;
}
const excluded =
  'head,script,style,noscript,img,video,canvas,svg,svg *,iframe,object,embed,.swatch,.color-swatch,[data-swatch],[role="radio"][aria-label],[data-aw-ignore],[data-aw-ignore] *,[data-aw-root],[data-aw-root] *';
/** Invert solid sRGB paint, preserving opacity. Unsupported color spaces are left intact. */
export function invertRGB(value: string): string | undefined {
  const match = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!match) return;
  const parts = match[1]!
    .split(/[,\s/]+/)
    .filter(Boolean)
    .map(Number);
  if (parts.length < 3 || parts.length > 4 || parts.some((n) => !Number.isFinite(n))) return;
  const [r, g, b, alpha = 1] = parts;
  if ([r!, g!, b!].some((n) => n < 0 || n > 255) || alpha < 0 || alpha > 1 || !alpha) return;
  return `rgba(${255 - r!}, ${255 - g!}, ${255 - b!}, ${alpha})`;
}
/** No ancestor filter: fixed positioning, media pixels and embedded documents stay intact. */
export class ColorInversion {
  private paints = new Map<HTMLElement, Paint[]>();
  private observer?: MutationObserver;
  private pending = new Set<Element>();
  private frame = 0;
  private warned = false;
  private originalStyle: (node: HTMLElement) => boolean;
  private onError: (error: unknown) => void;
  constructor(originalStyle: (node: HTMLElement) => boolean, onError: (error: unknown) => void) {
    this.originalStyle = originalStyle;
    this.onError = onError;
  }
  private owns(node: HTMLElement, paint: Paint) {
    return (
      node.style.getPropertyValue(paint.property) === paint.written &&
      node.style.getPropertyPriority(paint.property) === 'important'
    );
  }
  private restore(node: HTMLElement, paint: Paint) {
    if (!this.owns(node, paint)) return;
    if (paint.value) node.style.setProperty(paint.property, paint.value, paint.priority);
    else node.style.removeProperty(paint.property);
    if (!node.getAttribute('style') && !this.originalStyle(node)) node.removeAttribute('style');
  }
  private paint(roots: Element[]) {
    const nodes = new Set<HTMLElement>();
    const accept = (node: Element) =>
      node instanceof HTMLElement &&
      !node.matches(excluded) &&
      !node.closest('[data-aw-ignore],[data-aw-root]') &&
      getComputedStyle(node).backgroundImage === 'none';
    for (const root of roots) {
      if (!accept(root)) continue;
      let safe = true;
      for (let parent = root.parentElement; parent; parent = parent.parentElement)
        if (!accept(parent)) {
          safe = false;
          break;
        }
      if (!safe) continue;
      if (!this.paints.has(root as HTMLElement)) nodes.add(root as HTMLElement);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
        acceptNode: (node) =>
          accept(node as Element) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
      });
      while (walker.nextNode()) {
        const node = walker.currentNode as HTMLElement;
        if (!this.paints.has(node)) nodes.add(node);
      }
    }
    // New children must read author colors, not inherit already inverted ancestor colors.
    const ancestors = new Set<HTMLElement>();
    for (const node of nodes)
      for (let parent = node.parentElement; parent; parent = parent.parentElement)
        if (this.paints.has(parent)) ancestors.add(parent);
    const reinstate: [HTMLElement, Paint][] = [];
    for (const node of ancestors)
      for (const paint of this.paints.get(node)!)
        if (this.owns(node, paint)) {
          reinstate.push([node, paint]);
          this.restore(node, paint);
        }
    const reads = [...nodes].slice(0, Math.max(0, 5000 - this.paints.size)).map((node) => {
      const css = getComputedStyle(node);
      return {
        node,
        colors: properties.map((property) => {
          const value = css.getPropertyValue(property);
          return [
            property,
            node === document.documentElement &&
            property === 'background-color' &&
            /^(transparent|rgba\(0, 0, 0, 0\))$/.test(value)
              ? 'rgb(255, 255, 255)'
              : value,
          ] as const;
        }),
      };
    });
    for (const [node, paint] of reinstate)
      node.style.setProperty(paint.property, paint.written, 'important');
    if (reads.length < nodes.size && !this.warned) {
      this.warned = true;
      console.warn('[Accessibility preferences] Color inversion is limited to 5000 elements.');
    }
    for (const { node, colors } of reads) {
      this.originalStyle(node);
      const paints: Paint[] = [];
      for (const [property, color] of colors) {
        const inverted = invertRGB(color);
        if (!inverted) continue;
        const paint = {
          property,
          value: node.style.getPropertyValue(property),
          priority: node.style.getPropertyPriority(property),
          written: '',
        };
        node.style.setProperty(property, inverted, 'important');
        paint.written = node.style.getPropertyValue(property);
        paints.push(paint);
      }
      this.paints.set(node, paints);
    }
  }
  start() {
    if (this.observer) return;
    this.paint([document.documentElement]);
    this.observer = new MutationObserver((records) => {
      for (const record of records)
        if (record.target instanceof Element && !record.target.closest('[data-aw-root]'))
          for (const node of record.addedNodes) if (node instanceof Element) this.pending.add(node);
      if (this.frame || !this.pending.size) return;
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        try {
          for (const [node, paints] of this.paints)
            if (!node.isConnected) {
              for (const paint of paints) this.restore(node, paint);
              this.paints.delete(node);
            }
          this.paint([...this.pending].filter((node) => node.isConnected));
          this.pending.clear();
        } catch (error) {
          this.onError(error);
        }
      });
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }
  stop() {
    this.observer?.disconnect();
    this.observer = undefined;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pending.clear();
    for (const [node, paints] of this.paints) for (const paint of paints) this.restore(node, paint);
    this.paints.clear();
  }
}
