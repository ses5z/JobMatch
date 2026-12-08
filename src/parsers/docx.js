/** DOCX -> text with mammoth (loaded lazily). List items keep a "- " marker. */
export async function parseDocx(file) {
  const mammoth = (await import('mammoth/mammoth.browser.js')).default;
  const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  return htmlToText(html);
}

/** Convert mammoth's simple HTML to line-based text (exported for testing). */
export function htmlToText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines = [];
  const walk = (node) => {
    for (const el of node.children) {
      const tag = el.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol') {
        for (const li of el.children) lines.push('- ' + li.textContent.trim());
      } else if (tag === 'table') {
        for (const tr of el.querySelectorAll('tr'))
          lines.push([...tr.children].map((c) => c.textContent.trim()).join('  '));
      } else if (/^h[1-6]$/.test(tag)) {
        lines.push('', el.textContent.trim());
      } else if (el.children.length && tag !== 'p') {
        walk(el);
      } else {
        lines.push(el.textContent.trim());
      }
    }
  };
  walk(doc.body);
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
