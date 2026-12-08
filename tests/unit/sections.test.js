import { describe, it, expect } from 'vitest';
import { detectSections, headingOf, sectionText } from '../../src/core/sections.js';

const CV = `Jane Doe
SUMMARY
Hello.
Work Experience:
- Did things
EDUCATION
BA
Technical Skills
Excel`;

describe('sections', () => {
  const s = detectSections(CV);
  it('finds sections regardless of case/aliases', () => {
    expect(s.found).toEqual(['summary', 'experience', 'education', 'skills']);
  });
  it('reports missing sections', () => {
    expect(s.missing).toEqual(['projects']);
  });
  it('returns section text', () => {
    expect(sectionText(s, 'education')).toBe('BA');
    expect(sectionText(s, 'projects')).toBe('');
  });
  it('does not treat sentences as headings', () => {
    expect(headingOf('My experience is vast and long.')).toBeNull();
    expect(headingOf('Skills & Tools')).toBe('skills');
    expect(headingOf('')).toBeNull();
    expect(headingOf('x'.repeat(60))).toBeNull();
  });
  it('handles empty text', () => {
    const e = detectSections('');
    expect(e.found).toEqual([]);
    expect(e.missing).toHaveLength(5);
    expect(detectSections(null).found).toEqual([]);
  });
  it('ignores duplicate headings', () => {
    expect(detectSections('Skills\nA\nSkills\nB').found).toEqual(['skills']);
  });
});
