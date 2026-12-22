/** Layout checks the screenshot script runs in the page: horizontal scroll, text that overlaps other text, and text outside the card's surface. */

interface Box { parent: Element; text: string; x: number; y: number; right: number; bottom: number }

/** Every text node under `root`, in nested shadow roots too, with its rendered box. */
function textBoxes(root: Node, out: Box[] = []): Box[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const shadow = (node as Element).shadowRoot;
      if (shadow) textBoxes(shadow, out);
    } else if (node.nodeValue?.trim()) {
      const parent = node.parentElement;
      if (!parent || ["STYLE", "SCRIPT", "OPTION"].includes(parent.tagName)) continue;
      const style = getComputedStyle(parent);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        out.push({ parent, text: node.nodeValue.trim().slice(0, 40), x: r.x, y: r.y, right: r.right, bottom: r.bottom });
      }
    }
  }
  return out;
}

export interface Checks {
  viewport: number;
  scrollWidth: number;
  horizontalScroll: boolean;
  boxes: number;
  overlaps: string[];
  outside: string[];
}

export function layoutChecks(host: Element): Checks {
  const boxes = textBoxes(host);
  const surface = (host.shadowRoot?.querySelector("ha-card") ?? host).getBoundingClientRect();
  const overlaps: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      const w = Math.min(a.right, b.right) - Math.max(a.x, b.x);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
      const nested = a.parent.contains(b.parent) || b.parent.contains(a.parent);
      // Overlapping boxes, or boxes of separate pieces of text that touch on one line.
      if ((w > 1.5 && h > 3) || (!nested && w > -2 && h > 3 && a.parent !== b.parent)) overlaps.push(`"${a.text}" x "${b.text}"`);
    }
  }
  const outside = boxes.filter((b) => b.x < surface.x - 0.5 || b.right > surface.right + 0.5 || b.y < surface.y - 0.5 || b.bottom > surface.bottom + 0.5).map((b) => b.text);
  const doc = document.documentElement;
  return { viewport: doc.clientWidth, scrollWidth: doc.scrollWidth, horizontalScroll: doc.scrollWidth > doc.clientWidth + 1, boxes: boxes.length, overlaps, outside };
}
