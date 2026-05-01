/**
 * Resume Extractor Service — Rule-based extraction with robust heuristics.
 * Handles common PDF layout artifacts: merged columns, inline contact rows, etc.
 */

// ─── Patterns ─────────────────────────────────────────────────────────────────

const EMAIL_RE    = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE    = /(?:\+?91[\s\-]?)?[\+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}/g;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9\-_%]+\/?/gi;
const GITHUB_RE   = /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9\-_%]+\/?/gi;
const YEAR_RE     = /\b(19|20)\d{2}\b/g;
const URL_RE      = /https?:\/\/[^\s,)>]+/gi;

// Month names for date detection
const MONTH_NAMES = /Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?/i;

// A "date range line" must have a month+year OR two years, not just "current" alone
const DATE_LINE_RE = new RegExp(
  `(${MONTH_NAMES.source}\\s+\\d{4}|\\d{4})\\s*[–\\-—to]+\\s*(${MONTH_NAMES.source}\\s+\\d{4}|\\d{4}|Present|Current)`,
  'i'
);

const SECTION_HEADERS = [
  'experience', 'work experience', 'professional experience', 'employment',
  'employment history', 'work history', 'career',
  'education', 'academic', 'qualifications',
  'skills', 'technical skills', 'core competencies', 'technologies',
  'summary', 'objective', 'profile', 'about',
  'projects', 'certifications', 'training', 'achievements', 'awards',
  'languages', 'interests', 'publications',
];

const EXP_HEADERS  = ['experience', 'work experience', 'professional experience', 'employment', 'career'];
const EDU_HEADERS  = ['education', 'academic', 'qualifications'];
const SKILL_HEADERS = ['skills', 'technical skills', 'core competencies', 'technologies', 'languages'];
const SUM_HEADERS  = ['summary', 'objective', 'profile', 'about'];
const PROJ_HEADERS = ['projects'];

// Words that when appearing alone look like dates but aren't job entries
const FALSE_CURRENT = /\bconcurrent(ly)?\b|\bcurrently\b/i;

// Table header words that indicate a PDF table row — skip these
const TABLE_HEADER_RE = /^(degree|institute|institution|percentage|grade|cgpa|gpa|year|marks|score|stream|board|subject)\b/i;

// ─── Main Extractor ───────────────────────────────────────────────────────────

export function extractResumeData(rawText) {
  // Normalize: collapse multiple spaces, but preserve newlines
  const normalized = rawText
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  const lines = normalized
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  const data = {
    fullName: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    location: { city: '', state: '', country: '', zip: '', full: '' },
    links: { linkedin: '', github: '', portfolio: '', other: [] },
    skills: [],
    workExperience: [],
    education: [],
    summary: '',
    rawText,
  };

  // ── 1. Email ───────────────────────────────────────────────────
  // Clean merged text before matching: "TechnologyShubham@gmail.com" → find the @
  const emailMatch = normalized.match(EMAIL_RE);
  if (emailMatch) {
    // Pick the shortest one that looks clean (no camelCase prefix artifacts)
    const clean = emailMatch
      .map(e => e.toLowerCase())
      .sort((a, b) => a.length - b.length);
    data.email = clean[0];
  }

  // ── 2. Phone ──────────────────────────────────────────────────
  // Reset lastIndex because we're reusing the regex
  PHONE_RE.lastIndex = 0;
  const phoneMatches = normalized.match(PHONE_RE);
  if (phoneMatches) {
    data.phone = phoneMatches[0].replace(/\s+/g, '').replace(/^0+/, '+');
  }

  // ── 3. LinkedIn / GitHub ──────────────────────────────────────
  const linkedins = normalized.match(LINKEDIN_RE);
  if (linkedins) data.links.linkedin = linkedins[0].replace(/https?:\/\/(www\.)?/, '');

  // GitHub: skip "Github" as plain text (no .com) — look for actual URL or github.com/user
  const githubs = normalized.match(GITHUB_RE);
  if (githubs) data.links.github = githubs[0].replace(/https?:\/\/(www\.)?/, '');

  // ── 4. Portfolio URLs ─────────────────────────────────────────
  const allUrls = normalized.match(URL_RE) || [];
  const portfolioUrls = allUrls.filter(u => {
    const l = u.toLowerCase();
    return !l.includes('linkedin.com') && !l.includes('github.com');
  });
  if (portfolioUrls.length) {
    data.links.portfolio = portfolioUrls[0];
    data.links.other = portfolioUrls.slice(1);
  }

  // ── 5. Name ───────────────────────────────────────────────────
  data.fullName = extractName(lines, data.email);
  if (data.fullName) {
    const parts = data.fullName.trim().split(/\s+/);
    data.firstName = parts[0] || '';
    data.lastName = parts.slice(1).join(' ') || '';
  }

  // ── 6. Location ───────────────────────────────────────────────
  data.location = extractLocation(lines);

  // ── 7. Section-based ─────────────────────────────────────────
  const sections = splitIntoSections(lines);
  data.skills = extractSkills(sections);
  data.workExperience = extractWorkExperience(sections);
  data.education = extractEducation(sections);
  data.summary = extractSummary(sections);

  return data;
}

// ─── Name Extraction ──────────────────────────────────────────────────────────

function extractName(lines, email) {
  const emailUser = email ? email.split('@')[0].replace(/\d+/g, '').toLowerCase() : '';

  const skipRe = [
    /[@+]/,                          // contact info
    /\d{5,}/,                        // long number (phone)
    /^https?:\/\//i,                 // URL
    /^(resume|cv|curriculum vitae)$/i,
    /\b(summary|objective|profile|skills|experience|education|projects)\b/i,
    /\b(bachelor|master|b\.tech|m\.tech|bsc|msc|phd|b\.sc|m\.sc)\b/i,
    TABLE_HEADER_RE,
  ];

  for (const line of lines.slice(0, 10)) {
    if (line.length < 2 || line.length > 70) continue;

    // Strip trailing phone numbers / contact from the same line
    // e.g. "Shubham Gupta +91-7007701475" → "Shubham Gupta"
    const stripped = line
      .replace(/\+?\d[\d\s\-().]{7,}/g, '')  // remove phone-like sequences
      .replace(/[|•·]/g, '')
      .trim();

    if (stripped.length < 2) continue;
    if (skipRe.some(p => p.test(stripped))) continue;

    // Must be 1–4 words, only letters/spaces/hyphens/dots, title-ish
    if (!/^[A-Za-z][a-zA-Z\s.\-']{1,50}$/.test(stripped)) continue;
    const wordCount = stripped.split(/\s+/).length;
    if (wordCount < 1 || wordCount > 4) continue;

    // Don't use it if it looks like a job title (contains "engineer", "developer", "intern", etc.)
    if (/\b(engineer|developer|intern|manager|analyst|designer|consultant|director|officer|lead|senior|junior|associate)\b/i.test(stripped)) continue;

    // Don't use it if the email username (stripped of numbers) is very similar
    if (emailUser && stripped.toLowerCase().replace(/\s/g, '').startsWith(emailUser.slice(0, 5))) {
      // Still accept it — the name matching the email is expected (shubham → shubhamguptaa70)
      // Just skip if it IS the email username with numbers
    }

    return stripped;
  }
  return '';
}

// ─── Location Extraction ──────────────────────────────────────────────────────

function extractLocation(lines) {
  const loc = { city: '', state: '', country: '', zip: '', full: '' };

  for (const line of lines.slice(0, 20)) {
    // "City, ST 12345"
    const m1 = line.match(/^([A-Za-z\s]+),\s*([A-Z]{2})\s*(\d{5})?/);
    if (m1) {
      loc.city = m1[1].trim(); loc.state = m1[2]; loc.zip = m1[3] || '';
      loc.full = line; break;
    }
    // "City, State, Country"
    const m2 = line.match(/^([A-Za-z\s]+),\s*([A-Za-z\s]+),\s*([A-Za-z\s]+)$/);
    if (m2) {
      loc.city = m2[1].trim(); loc.state = m2[2].trim(); loc.country = m2[3].trim();
      loc.full = line; break;
    }
  }
  return loc;
}

// ─── Section Splitter ─────────────────────────────────────────────────────────

function splitIntoSections(lines) {
  const sections = { header: [] };
  let currentSection = 'header';

  for (const line of lines) {
    const lower = line.toLowerCase().replace(/[^a-z\s]/g, '').trim();
    const matched = SECTION_HEADERS.find(h => lower === h || lower === h + 's');
    if (matched && line.length < 60 && !/[.!?,]$/.test(line)) {
      currentSection = matched;
      if (!sections[currentSection]) sections[currentSection] = [];
    } else {
      if (!sections[currentSection]) sections[currentSection] = [];
      sections[currentSection].push(line);
    }
  }

  return sections;
}

// ─── Skills Extraction ────────────────────────────────────────────────────────

function extractSkills(sections) {
  const lines = getSection(sections, SKILL_HEADERS);
  if (!lines) return [];

  const raw = lines.join('\n');

  // Split on common delimiters
  const items = raw
    .split(/[,|•·\n\t]+/)
    .map(s => s.trim())
    .filter(s => {
      if (s.length < 1 || s.length > 60) return false;
      if (/^\d+$/.test(s)) return false;               // pure numbers
      if (/^(and|or|the|for|with|using|in|of|to)$/i.test(s)) return false;
      if (/^[A-Z][a-z]+ing:/.test(s)) return false;     // "Programming Languages:" prefix
      return true;
    })
    .map(s => {
      // Remove "Programming Languages:" type prefixes
      return s.replace(/^[A-Za-z\s]+:\s*/, '').trim();
    })
    .filter(s => s.length > 1);

  // De-duplicate
  return [...new Set(items)];
}

// ─── Work Experience Extraction ───────────────────────────────────────────────

function extractWorkExperience(sections) {
  const expLines = getSection(sections, EXP_HEADERS);
  if (!expLines?.length) return [];

  const experiences = [];
  let current = null;

  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];

    // Skip tool/stack lines (e.g. "Tools: [React.js, Node.js]")
    if (/^tools?:/i.test(line)) {
      if (current) current.description += ' [Tools: ' + line.replace(/^tools?:\s*/i, '') + ']';
      continue;
    }

    // Detect a "new job entry" line — must contain a proper date range (month year — month year)
    // NOT just "current" alone (catches "concurrent" false positives)
    const isDateRange = DATE_LINE_RE.test(line);

    if (isDateRange && !FALSE_CURRENT.test(line)) {
      // Save previous entry
      if (current) experiences.push(sanitizeExp(current));

      current = {
        title: '',
        company: '',
        location: '',
        startDate: '',
        endDate: '',
        isCurrent: /present|current/i.test(line) && !FALSE_CURRENT.test(line),
        description: '',
      };

      // Extract dates from the line
      const dateRange = line.match(DATE_LINE_RE);
      if (dateRange) {
        current.startDate = dateRange[1]?.trim() || '';
        current.endDate = dateRange[2]?.trim() || '';
      }

      // The non-date part of the line = "Company   Title" or just company
      const nonDate = line
        .replace(DATE_LINE_RE, '')
        .replace(/[–\-—]/g, ' ')
        .trim();

      // Split by 2+ spaces to find company/title parts
      const parts = nonDate.split(/\s{2,}|\|/).map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        current.company = parts[0];
        current.title = parts[1];
      } else if (parts.length === 1) {
        current.company = parts[0];
      }

    } else if (current) {
      // Fill in company/title if not yet set
      if (!current.title && !isJobTitle(line) === false && line.length < 80 && !current.company) {
        current.company = line;
      } else if (!current.title && isJobTitle(line) && line.length < 80) {
        current.title = line;
      } else {
        // Accumulate description — skip bullet-only lines
        const clean = line.replace(/^[•·\-–—]\s*/, '');
        if (clean.length > 3) {
          current.description += (current.description ? ' ' : '') + clean;
        }
      }
    }
  }

  if (current) experiences.push(sanitizeExp(current));
  return experiences.filter(e => e.company || e.title);
}

function sanitizeExp(exp) {
  return {
    ...exp,
    description: exp.description.slice(0, 800), // trim very long descriptions
  };
}

function isJobTitle(line) {
  return /\b(engineer|developer|intern|manager|analyst|designer|consultant|director|officer|lead|senior|junior|associate|scientist|architect|specialist|coordinator|executive|head)\b/i.test(line);
}

// ─── Education Extraction ─────────────────────────────────────────────────────

function extractEducation(sections) {
  const eduLines = getSection(sections, EDU_HEADERS);
  if (!eduLines?.length) return [];

  const DEGREE_RE = /\b(bachelor|master|phd|doctorate|associate|b\.?tech|m\.?tech|b\.?e\.?|bsc|msc|b\.?sc|m\.?sc|b\.?a\.?|m\.?a\.?|mba|b\.?s\.?|m\.?s\.?)\b/i;

  const entries = [];
  let current = null;

  for (const line of eduLines) {
    // Skip table header rows (DegreeInstitutionPercentageYear, etc.)
    if (TABLE_HEADER_RE.test(line)) continue;
    // Skip lines that are just numbers/percentages
    if (/^[\d%\s\-–]+$/.test(line)) continue;
    // Skip very short lines
    if (line.length < 4) continue;

    const hasDegree = DEGREE_RE.test(line);
    const hasYear = YEAR_RE.test(line);
    YEAR_RE.lastIndex = 0;

    if (hasDegree) {
      if (current) entries.push(current);
      current = { institution: '', degree: '', field: '', graduationYear: '', gpa: '' };

      // Extract year
      const years = line.match(YEAR_RE);
      if (years) current.graduationYear = years[years.length - 1];
      YEAR_RE.lastIndex = 0;

      // Extract degree and field
      const degMatch = line.match(DEGREE_RE);
      if (degMatch) {
        current.degree = degMatch[0].toUpperCase().replace(/\./g, '.');
      }

      // Rest = field of study
      let field = line
        .replace(DEGREE_RE, '')
        .replace(YEAR_RE, '')
        .replace(/[-–—|•·()[\]]/g, ' ')
        .replace(/\d+%/g, '')
        .trim();
      YEAR_RE.lastIndex = 0;

      // Clean up stray punctuation
      field = field.replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '').trim();
      current.field = field;

    } else if (current) {
      if (!current.institution && line.length < 120) {
        current.institution = line
          .replace(/\d+%/g, '')
          .replace(YEAR_RE, '')
          .replace(/\s+/g, ' ')
          .trim();
        YEAR_RE.lastIndex = 0;
      } else if (/gpa|cgpa|percentage|score/i.test(line)) {
        const gpaMath = line.match(/[\d.]+/);
        if (gpaMath) current.gpa = gpaMath[0];
      } else if (hasYear && !current.graduationYear) {
        const years = line.match(YEAR_RE);
        if (years) current.graduationYear = years[years.length - 1];
        YEAR_RE.lastIndex = 0;
      }
    }
  }

  if (current) entries.push(current);
  return entries.filter(e => e.degree || e.institution);
}

// ─── Summary Extraction ───────────────────────────────────────────────────────

function extractSummary(sections) {
  const lines = getSection(sections, SUM_HEADERS);
  return lines ? lines.join(' ').trim() : '';
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getSection(sections, keys) {
  for (const key of keys) {
    if (sections[key]?.length > 0) return sections[key];
    const found = Object.keys(sections).find(k => k.includes(key) || key.includes(k));
    if (found && sections[found]?.length > 0) return sections[found];
  }
  return null;
}
