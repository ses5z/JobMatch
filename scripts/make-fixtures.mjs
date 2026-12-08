// Generates fictional CV fixtures (PDF, DOCX, TXT). Every person here is made up.
import { writeFileSync, mkdirSync } from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';

const OUT = 'tests/fixtures';
mkdirSync(OUT, { recursive: true });

const sections = [
  [
    'Jordan Ellis',
    [
      'Junior Data Analyst',
      'jordan.ellis@example.com | +1 555 010 2299 | linkedin.com/in/jordan-ellis-demo',
    ],
  ],
  ['SUMMARY', ['Curious analyst who enjoys cleaning data and building clear dashboards.']],
  [
    'EXPERIENCE',
    [
      'Data Intern, Harbor Retail Co    Jun 2024 - Present',
      '- Built Tableau dashboards that cut weekly reporting time by 40%',
      '- Wrote SQL queries to clean sales data for 12 stores',
      '- Presented insights to 3 stakeholders every month',
    ],
  ],
  ['EDUCATION', ['B.S. in Statistics, Riverside University    Sep 2020 - May 2024']],
  ['SKILLS', ['SQL, Excel, Python, Tableau, Communication, Problem solving']],
];

// TXT
const txt = sections.map(([h, l]) => [h, ...l].join('\n')).join('\n\n') + '\n';
writeFileSync(`${OUT}/sample-cv.txt`, txt);

// PDF
const pdf = await PDFDocument.create();
const font = await pdf.embedFont(StandardFonts.Helvetica);
const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
const page = pdf.addPage([595, 842]);
let y = 790;
for (const [head, lines] of sections) {
  page.drawText(head, { x: 50, y, size: 14, font: bold });
  y -= 20;
  for (const line of lines) {
    page.drawText(line, { x: 50, y, size: 10.5, font });
    y -= 15;
  }
  y -= 10;
}
writeFileSync(`${OUT}/sample-cv.pdf`, await pdf.save());

// DOCX
const children = [];
for (const [head, lines] of sections) {
  children.push(new Paragraph({ text: head, heading: HeadingLevel.HEADING_2 }));
  for (const line of lines) {
    if (line.startsWith('- '))
      children.push(
        new Paragraph({ children: [new TextRun(line.slice(2))], bullet: { level: 0 } }),
      );
    else children.push(new Paragraph({ children: [new TextRun(line)] }));
  }
}
const doc = new Document({ sections: [{ children }] });
writeFileSync(`${OUT}/sample-cv.docx`, await Packer.toBuffer(doc));
console.log('fixtures written');
