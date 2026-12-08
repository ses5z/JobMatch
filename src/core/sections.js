/** CV section detection. Pure functions. */

export const SECTION_ALIASES = {
  summary: [
    'summary',
    'professional summary',
    'profile',
    'professional profile',
    'objective',
    'career objective',
    'about me',
    'about',
    'personal statement',
    'career summary',
  ],
  experience: [
    'experience',
    'work experience',
    'professional experience',
    'employment',
    'employment history',
    'work history',
    'internships',
    'internship experience',
    'relevant experience',
    'career history',
  ],
  education: [
    'education',
    'academic background',
    'education and training',
    'academics',
    'qualifications',
  ],
  skills: [
    'skills',
    'technical skills',
    'core competencies',
    'competencies',
    'key skills',
    'tools',
    'technologies',
    'skills and tools',
    'skills tools',
    'tools and technologies',
    'core skills',
  ],
  projects: [
    'projects',
    'personal projects',
    'selected projects',
    'academic projects',
    'side projects',
  ],
};

export const REQUIRED_SECTIONS = ['summary', 'experience', 'education', 'skills', 'projects'];

function normalizeHeading(line) {
  return line
    .toLowerCase()
    .replace(/[:\-–—_*#|]+$/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Return the section key a line is a heading for, or null. */
export function headingOf(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.split(/\s+/).length > 5 || trimmed.length > 40) return null;
  if (/[.!?]$/.test(trimmed)) return null;
  const norm = normalizeHeading(trimmed);
  for (const [key, aliases] of Object.entries(SECTION_ALIASES)) {
    if (aliases.includes(norm)) return key;
  }
  return null;
}

/**
 * Detect sections in a CV.
 * @returns {{found: string[], missing: string[], ranges: Record<string,{start:number,end:number}>, lines: string[]}}
 */
export function detectSections(cvText) {
  const lines = String(cvText ?? '').split(/\r?\n/);
  const headings = [];
  lines.forEach((line, i) => {
    const key = headingOf(line);
    if (key && !headings.some((h) => h.key === key)) headings.push({ key, line: i });
  });
  const ranges = {};
  headings.forEach((h, idx) => {
    const end = idx + 1 < headings.length ? headings[idx + 1].line : lines.length;
    ranges[h.key] = { start: h.line + 1, end };
  });
  const found = headings.map((h) => h.key);
  const missing = REQUIRED_SECTIONS.filter((s) => !found.includes(s));
  return { found, missing, ranges, lines };
}

/** Text of a section, or '' if absent. */
export function sectionText(sections, key) {
  const r = sections.ranges[key];
  return r ? sections.lines.slice(r.start, r.end).join('\n') : '';
}
