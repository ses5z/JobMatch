export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export class ParseError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export function fileKind(file) {
  const name = (file.name || '').toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return 'pdf';
  if (name.endsWith('.docx') || file.type.includes('wordprocessingml')) return 'docx';
  if (name.endsWith('.txt') || file.type === 'text/plain') return 'txt';
  return null;
}

/** Read a CV file in the browser and return plain text. Throws ParseError(code). */
export async function readCvFile(file) {
  const kind = fileKind(file);
  if (!kind) throw new ParseError('unsupported');
  if (file.size > MAX_FILE_BYTES) throw new ParseError('tooBig');
  let text;
  try {
    if (kind === 'pdf') text = (await import('./pdf.js')).parsePdf(file);
    else if (kind === 'docx') text = (await import('./docx.js')).parseDocx(file);
    else text = (await import('./txt.js')).parseTxt(file);
    text = await text;
  } catch {
    throw new ParseError('parse');
  }
  if (!text || !text.trim()) throw new ParseError('noText');
  return text;
}
