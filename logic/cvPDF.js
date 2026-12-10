import { regularWidths, boldWidths } from './cvFontWidths.js';
import { linkedinURL, validateCV } from './cvDrafts.js';

const width = 595.28;
const height = 841.89;
const margin = 48;
const bottom = 44;
const lineWidth = width - 2 * margin;
const ink = '0.125 0.165 0.195';
const teal = '0.106 0.277 0.347';
const muted = '0.25 0.34 0.40';
const rule = '0.60 0.69 0.74';
const cp1252 = [..."€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ"];

function encode(value) {
  return [...value.replace(/[\u00A0\u202F]/g, ' ').replace(/\u2011/g, '-').normalize('NFC')].map(char => {
    const code = char.codePointAt(0);
    if (code >= 32 && code <= 126 || code >= 160 && code <= 255) return code;
    const special = cp1252.indexOf(char);
    if (special !== -1) return special + 128;
    throw new Error('The CV template cannot print one of the characters you entered. Use Latin letters or standard punctuation.');
  });
}

const hex = value => encode(value).map(byte => byte.toString(16).padStart(2, '0')).join('');
const measured = (value, size, bold) =>
  encode(value).reduce((sum, byte) => sum + (bold ? boldWidths : regularWidths)[byte - 32], 0) * size / 1000;
const number = value => Number(value.toFixed(2));
const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
const lines = value => String(value ?? '').split(/\r?\n/).map(clean).filter(Boolean);
const items = value => (Array.isArray(value) ? value.map(clean) : lines(value)).filter(Boolean);

function wrap(text, size, bold, max, firstWidth = max) {
  const result = [];
  let line = '';
  let limit = firstWidth;
  const finish = () => { if (line) result.push(line); line = ''; limit = max; };
  for (const word of clean(text).split(' ').filter(Boolean)) {
    const trial = line ? line + ' ' + word : word;
    if (measured(trial, size, bold) <= limit) {
      line = trial;
      continue;
    }
    if (line) finish();
    if (measured(word, size, bold) <= limit) {
      line = word;
    } else {
      for (const char of word) {
        if (measured(line + char, size, bold) > limit) finish();
        line += char;
      }
    }
  }
  finish();
  return result;
}

function layoutCV(cv) {
  const pages = [];
  const name = clean(cv.contact.fullName);
  let page;
  let y;
  function addPage(continued = false) {
    page = { commands: [], links: [] };
    pages.push(page);
    y = height - 42;
    if (continued) {
      paragraph(name, { size: 12, color: teal, bold: true, leading: 19 });
      page.commands.push(`${rule} RG 0.45 w ${margin} ${number(y)} m ${width - margin} ${number(y)} l S`);
      y -= 14;
    }
  }
  function room(points) {
    if (y - points < bottom) addPage(true);
  }
  function paint(text, x, size, bold, color) {
    page.commands.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${color} rg 1 0 0 1 ${number(x)} ${number(y)} Tm <${hex(text)}> Tj ET`);
  }
  function paragraph(text, opts = {}) {
    const { indent = 0, bullet = false, url, size = 10.3, leading = 13.75, bold = false, color = ink } = opts;
    const segments = wrap(text, size, bold, lineWidth - indent);
    segments.forEach((segment, index) => {
      room(leading);
      if (bullet && index === 0) paint('•', margin + 3, size, false, ink);
      paint(segment, margin + indent, size, bold, color);
      if (url) page.links.push({ url, x: margin + indent, y, size, w: measured(segment, size, bold) });
      y -= leading;
    });
  }
  function section(title) {
    room(56);
    y -= 9;
    paint(title, margin, 12, true, teal);
    y -= 5;
    page.commands.push(`${rule} RG 0.55 w ${margin} ${number(y)} m ${width - margin} ${number(y)} l S`);
    y -= 15;
  }
  function skillLine(value) {
    const split = value.indexOf(': ');
    const prefix = split > 0 ? value.slice(0, split + 2) : '';
    const offset = measured(prefix, 10.3, true);
    if (!prefix || offset > lineWidth * 0.65) {
      paragraph(value);
      return;
    }
    room(14);
    paint(prefix, margin, 10.3, true, ink);
    wrap(value.slice(split + 2), 10.3, false, lineWidth, lineWidth - offset).forEach((part, index) => {
      room(13.75);
      paint(part, margin + (index === 0 ? offset : 0), 10.3, false, ink);
      y -= 13.75;
    });
  }
  function row(title, dates, description, bullet = false) {
    room(46);
    paragraph(title, { bold: true });
    if (dates) paragraph(dates, { size: 9.4, color: muted, leading: 13.75 });
    for (const line of lines(description)) paragraph(line.replace(/^[•-]\s+/, ''), { indent: bullet ? 15 : 0, bullet });
    y -= 6;
  }

  addPage();
  y -= 19;
  paragraph(name, { size: 26, bold: true, leading: 22 });
  if (cv.role) paragraph(cv.role, { size: 12, color: teal, bold: true, leading: 16 });
  const email = clean(cv.contact.email);
  const linkedin = linkedinURL(cv.contact.linkedin);
  const contacts = [clean(cv.contact.location), email, linkedin.replace('https://www.', '')].filter(Boolean);
  const contactWidth = measured(contacts.join(' | '), 9.6, false);
  if (contacts.length && contactWidth <= lineWidth) {
    room(14);
    let x = margin;
    contacts.forEach((value, i) => {
      if (i) {
        paint(' | ', x, 9.6, false, ink);
        x += measured(' | ', 9.6, false);
      }
      paint(value, x, 9.6, false, ink);
      const span = measured(value, 9.6, false);
      const url = value === email ? 'mailto:' + email : value.startsWith('linkedin.com/') ? linkedin : '';
      if (url) page.links.push({ url, x, y, size: 9.6, w: span });
      x += span;
    });
    y -= 15;
  } else {
    paragraph(cv.contact.location, { size: 9.6 });
    paragraph(email, { size: 9.6, url: email ? 'mailto:' + email : '' });
    paragraph(linkedin.replace('https://www.', ''), { size: 9.6, url: linkedin });
  }
  y -= 2;
  const { summary, skills, experience = [], tools, education = [], projects = [] } = cv.content;
  if (clean(summary)) {
    section('Profile');
    for (const line of lines(summary)) paragraph(line);
  }
  if (items(skills).length) {
    section('Core Skills');
    for (const line of items(skills)) skillLine(line);
  }
  const jobs = experience.filter(entry => clean(entry.companyName) || clean(entry.jobTitle));
  if (jobs.length) {
    section('Professional Experience');
    for (const entry of jobs) row(
      [clean(entry.companyName), clean(entry.jobTitle)].filter(Boolean).join(': '),
      [clean(entry.from), clean(entry.to)].filter(Boolean).join(' - '), entry.description, true,
    );
  }
  if (items(tools).length) {
    section('Tools & Technical Skills');
    for (const line of items(tools)) skillLine(line);
  }
  const schools = education.filter(entry => clean(entry.schoolName) || clean(entry.qualification));
  if (schools.length) {
    section('Education');
    for (const entry of schools) {
      const school = [clean(entry.schoolName), clean(entry.qualification)].filter(Boolean).join(': ');
      room(34);
      skillLine(school);
      const dates = [clean(entry.from), clean(entry.to)].filter(Boolean).join(' - ');
      if (dates) paragraph(dates, { size: 9.4, color: muted });
      for (const line of lines(entry.description)) paragraph(line);
    }
  }
  if (projects.some(entry => clean(entry.name))) {
    section('Projects');
    for (const entry of projects.filter(item => clean(item.name))) row(entry.name, '', entry.description, true);
  }
  return pages;
}

export function createCVPDF(cv) {
  const error = validateCV(cv, { forExport: true });
  if (error) throw new Error(error);
  const pages = layoutCV(cv);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  ];
  const push = object => objects.push(object);
  const pageIds = pages.map(page => {
    const commands = page.commands.join('\n') + '\n';
    const stream = push(`<< /Length ${commands.length} >>\nstream\n${commands}endstream`);
    const links = page.links.map(({url, x, y, w, size}) => {
      const uri = encodeURI(url).replace(/[()]/g, c => c === '(' ? '%28' : '%29');
      const rect = [x, y-2, x+w, y+size].map(number).join(' ');
      return push(`<< /Type /Annot /Subtype /Link /Rect [${rect}] /Border [0 0 0] /A << /S /URI /URI (${uri}) >> >>`) + ' 0 R';
    });
    return push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${stream} 0 R /Annots [${links.join(' ')}] >>`);
  });
  objects[1] = `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map(id => id + ' 0 R').join(' ')}] >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f \n'];
  objects.forEach((object, i) => {
    offsets.push(String(pdf.length).padStart(10, '0') + ' 00000 n \n');
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  return pdf + `xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}

export function pdfFileName(name) {
  const safe = clean(name).replace(/[^\p{L}\p{N} _-]+/gu, '_').trim().slice(0, 120);
  return (safe || 'My_CV') + '.pdf';
}
