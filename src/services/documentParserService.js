/**
 * LearnLoop AI — Study Material Parser & Analyzer Service
 *
 * Performs real client-side text extraction for:
 *   - PDF  (via pdfjs-dist)
 *   - DOCX (via mammoth)
 *   - PPTX (via jszip + XML slide text parsing)
 *
 * Strips non-educational noise before indexing:
 *   - URLs, hyperlinks, domain strings, email addresses
 *   - Copyright notices, ISBN/DOI metadata, legal footers
 *   - Page numbers, slide numbers, TOC leader lines
 *   - Repeated headers & footers across pages/slides
 *   - Duplicate paragraphs
 *
 * Backend-ready swap point: set USE_BACKEND_MATERIAL_API = true when connecting
 * to FastAPI POST /api/materials/upload.
 */

import { nowISO, formatDate } from '../utils/dateTime'

export const USE_BACKEND_MATERIAL_API = false
export const BACKEND_MATERIAL_ENDPOINT = '/api/materials/upload'

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'pptx']
export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024 // 20 MB

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was',
  'one', 'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now',
  'old', 'see', 'two', 'way', 'who', 'did', 'its', 'let', 'put', 'say', 'she', 'too',
  'use', 'that', 'with', 'have', 'this', 'will', 'your', 'from', 'they', 'know', 'want',
  'been', 'good', 'much', 'some', 'time', 'very', 'when', 'come', 'here', 'just', 'like',
  'long', 'make', 'many', 'more', 'only', 'over', 'such', 'take', 'than', 'them', 'well',
  'were', 'what', 'also', 'into', 'each', 'then', 'used', 'using', 'which', 'their', 'there',
  'these', 'those', 'about', 'after', 'again', 'being', 'could', 'every', 'first', 'found',
  'great', 'never', 'other', 'place', 'right', 'shall', 'since', 'still', 'study',
  'think', 'three', 'under', 'water', 'where', 'while', 'world', 'would', 'write', 'years',
  'because', 'between', 'chapter', 'section', 'slide', 'example', 'examples', 'given',
  'should', 'without', 'through', 'during', 'before', 'always', 'called', 'within',
  'makes', 'allows', 'number', 'value', 'values', 'python', 'following', 'different',
  // Web / metadata / boilerplate words that must never become educational concepts
  'http', 'https', 'www', 'html', 'htm', 'php', 'asp', 'aspx', 'com', 'org', 'net', 'edu', 'gov',
  'copyright', 'reserved', 'rights', 'license', 'licensed', 'terms', 'privacy', 'policy',
  'page', 'pages', 'isbn', 'issn', 'doi', 'url', 'link', 'links', 'click', 'visit',
  'website', 'webpage', 'email', 'contact', 'press', 'university', 'course', 'courses',
  'syllabus', 'lecture', 'notes', 'contents', 'table', 'index', 'download', 'source',
  'references', 'reference', 'author', 'authors', 'edition', 'published', 'publisher',
])

const URL_REGEX = /(?:https?:\/\/|ftp:\/\/|www\.)\S+/gi
const BARE_DOMAIN_REGEX = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|net|edu|gov|io|co|uk|in|ai|dev|html?)\b(?:\/\S*)?/gi
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
const DOI_ISBN_REGEX = /\b(?:doi\s*:\s*\S+|isbn(?:-1[03])?\s*:?\s*[\dXx\- ]{8,})/gi

export function isNoiseLine(line = '') {
  const t = line.trim()
  if (!t) return true
  if (t.length < 3) return true
  // Pure page / slide numbers like "1", "Page 2 of 12", "2 / 12", "- 4 -"
  if (/^[-–—\[\(]?\s*(?:page|pg\.?|slide)?\s*\d+(?:\s*(?:of|\/)\s*\d+)?\s*[\]\)-–—]?$/i.test(t)) return true
  // Copyright / trademark / license / rights lines
  if (/©|\(c\)|\bcopyright\b|\ball rights reserved\b|\bcreative commons\b|\blicensed under\b|\bprivacy policy\b|\bterms of (?:use|service)\b/i.test(t)) return true
  // DOI / ISBN / ISSN / bibliography metadata
  if (/^(?:doi|isbn|issn|published by|printed in|author:|authors:|contact:|email:|website:|url:|source:)/i.test(t)) return true
  // Table of contents heading or dot-leader entries ("1. Intro ........ 3")
  if (/^table of contents$|^contents$/i.test(t)) return true
  if (/\.{4,}\s*\d*\s*$/.test(t)) return true
  // Lines that are mostly URLs, domains, or emails once stripped
  const stripped = t
    .replace(URL_REGEX, '')
    .replace(EMAIL_REGEX, '')
    .replace(BARE_DOMAIN_REGEX, '')
    .replace(DOI_ISBN_REGEX, '')
    .replace(/[|•·,;:()\[\]{}\-–—]+/g, ' ')
    .replace(/\b(?:visit|see|contact|at|for|more|info|information|interactive|animations|online|here|click|download|available)\b/gi, '')
    .trim()
  const alphaTokens = stripped.match(/[A-Za-z]{2,}/g) || []
  const hadWebToken = URL_REGEX.test(t) || EMAIL_REGEX.test(t) || BARE_DOMAIN_REGEX.test(t)
  URL_REGEX.lastIndex = 0
  EMAIL_REGEX.lastIndex = 0
  BARE_DOMAIN_REGEX.lastIndex = 0
  if (hadWebToken && alphaTokens.length < 4) return true
  // Non-alphabetic garbage lines (symbols/numbers only)
  if ((t.match(/[A-Za-z]/g) || []).length < 3) return true
  return false
}

export function stripInlineNoise(text = '') {
  return text
    .replace(URL_REGEX, ' ')
    .replace(EMAIL_REGEX, ' ')
    .replace(DOI_ISBN_REGEX, ' ')
    .replace(BARE_DOMAIN_REGEX, ' ')
    .replace(/\s*\|\s*/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.,;!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .trim()
}

export function isEducationalSentence(sentence = '') {
  const s = sentence.trim()
  if (s.length < 32 || s.length > 280) return false
  if (isNoiseLine(s)) return false
  // Never allow URL/email/domain/copyright remnants inside educational sentences
  if (/(?:https?:|ftp:|www\.|@|©|\ball rights reserved\b|\bcopyright\b|\bdoi:\b|\bisbn\b)/i.test(s)) {
    return false
  }
  const words = s.match(/[A-Za-z]+/g) || []
  if (words.length < 6) return false
  // Reject "Visit  for interactive animations" remnants left after stripping a URL
  if (/^(?:visit|see|click|contact|download|go to)\s+(?:for|at|to)\b/i.test(s)) return false
  if (/\b(?:visit|click|check)\s{1,2}(?:for|here|this)\b/i.test(s) && words.length < 10) return false
  return true
}

function removeRepeatedHeadersFooters(unitSections = []) {
  if (unitSections.length < 2) return unitSections
  const freq = new Map()
  unitSections.forEach((sec) => {
    const seenInPage = new Set()
    sec.text.split('\n').forEach((line) => {
      const key = line.trim().toLowerCase()
      if (key.length >= 4 && key.length <= 120 && !seenInPage.has(key)) {
        seenInPage.add(key)
        freq.set(key, (freq.get(key) || 0) + 1)
      }
    })
  })
  const repeated = new Set(
    [...freq.entries()]
      .filter(([, count]) => count >= 2 && count / unitSections.length >= 0.5)
      .map(([k]) => k)
  )
  return unitSections.map((sec) => ({
    ...sec,
    text: sec.text
      .split('\n')
      .filter((line) => !repeated.has(line.trim().toLowerCase()))
      .join('\n'),
  }))
}

function filterDocumentLines(rawText = '') {
  const seenParagraphs = new Set()
  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n')
  const lineFreq = new Map()
  rawLines.forEach((l) => {
    const k = l.trim().toLowerCase()
    if (k.length >= 8 && k.length <= 100 && !isLikelyHeading(l)) {
      lineFreq.set(k, (lineFreq.get(k) || 0) + 1)
    }
  })

  const cleaned = []
  let removedNoiseLines = 0
  let removedDuplicateLines = 0

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    // Drop repeated non-heading header/footer boilerplate occurring multiple times
    const lowerKey = trimmed.toLowerCase()
    if ((lineFreq.get(lowerKey) || 0) >= 2 && trimmed.length <= 100 && !isLikelyHeading(trimmed)) {
      // Detect likely header/footer (contains dash/pipe/press/notes/course code or short title)
      if (/[—|–]|\b(?:press|notes|lecture|university|syllabus|copyright|page|slide|department)\b/i.test(trimmed)) {
        removedNoiseLines++
        continue
      }
    }
    if (isNoiseLine(trimmed)) {
      removedNoiseLines++
      continue
    }
    const sanitized = stripInlineNoise(trimmed)
    if (!sanitized || isNoiseLine(sanitized)) {
      removedNoiseLines++
      continue
    }
    // Remove leftover link-promo sentence fragments like "Visit for interactive animations."
    if (/^(?:visit|see|click|contact|for more info)\b/i.test(sanitized) && sanitized.split(/\s+/).length <= 8) {
      removedNoiseLines++
      continue
    }
    const normDedup = sanitized.toLowerCase().replace(/\s+/g, ' ')
    if (normDedup.length >= 35 && seenParagraphs.has(normDedup)) {
      removedDuplicateLines++
      continue
    }
    if (normDedup.length >= 35) seenParagraphs.add(normDedup)
    cleaned.push(sanitized)
  }

  return { cleanedLines: cleaned, removedNoiseLines, removedDuplicateLines }
}

export function validateMaterialFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.' }
  }
  const ext = getFileExtension(file.name)
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file type ".${ext || 'unknown'}". Please upload a PDF, DOCX, or PPTX file.`,
    }
  }
  if (file.size === 0) {
    return { valid: false, error: 'The selected file is empty.' }
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File exceeds the 20 MB limit (${formatFileSize(file.size)}).`,
    }
  }
  return { valid: true, extension: ext }
}

export function getFileExtension(filename = '') {
  const parts = filename.toLowerCase().split('.')
  return parts.length > 1 ? parts.pop() : ''
}

export function formatFileSize(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function extractPdfText(arrayBuffer) {
  const pdfjsLib = await import('pdfjs-dist')
  try {
    const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default
  } catch {
    pdfjsLib.GlobalWorkerOptions.workerSrc = ''
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
    isEvalSupported: false,
  })
  const pdf = await loadingTask.promise
  const pages = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const content = await page.getTextContent()
    const lines = []
    let lastY = null
    let currentLine = []

    for (const item of content.items) {
      if (!('str' in item)) continue
      const y = Math.round(item.transform?.[5] ?? 0)
      if (lastY !== null && Math.abs(y - lastY) > 6) {
        if (currentLine.length) lines.push(currentLine.join(' ').trim())
        currentLine = []
      }
      if (item.str.trim()) currentLine.push(item.str.trim())
      lastY = y
    }
    if (currentLine.length) lines.push(currentLine.join(' ').trim())

    const text = lines.join('\n').trim()
    if (text) {
      pages.push({ label: `Page ${pageNum}`, text })
    }
  }

  const cleanedPages = removeRepeatedHeadersFooters(pages)

  return {
    unitCount: pdf.numPages,
    unitLabel: 'pages',
    sections: cleanedPages,
    fullText: cleanedPages.map((p) => p.text).join('\n\n'),
  }
}

async function extractDocxText(arrayBuffer) {
  const mammoth = await import('mammoth')
  const extractFn = mammoth.extractRawText || mammoth.default?.extractRawText
  const result = await extractFn({ arrayBuffer })
  const raw = (result?.value || '').replace(/\r\n/g, '\n').trim()
  const paragraphs = raw
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  return {
    unitCount: Math.max(1, Math.ceil(raw.split(/\s+/).filter(Boolean).length / 260)),
    unitLabel: 'est. pages',
    sections: [{ label: 'Document Content', text: paragraphs.join('\n\n') }],
    fullText: paragraphs.join('\n\n'),
  }
}

async function extractPptxText(arrayBuffer) {
  const JSZipModule = await import('jszip')
  const JSZip = JSZipModule.default || JSZipModule
  const zip = await JSZip.loadAsync(arrayBuffer)

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10)
      return na - nb
    })

  const parser = new DOMParser()
  const slides = []

  for (let i = 0; i < slideFiles.length; i++) {
    const xmlStr = await zip.files[slideFiles[i]].async('string')
    const doc = parser.parseFromString(xmlStr, 'application/xml')
    const paragraphNodes = Array.from(doc.getElementsByTagName('a:p'))
    const lines = paragraphNodes
      .map((pNode) =>
        Array.from(pNode.getElementsByTagName('a:t'))
          .map((t) => t.textContent || '')
          .join('')
          .trim()
      )
      .filter(Boolean)

    if (lines.length) {
      slides.push({ label: `Slide ${i + 1}`, text: lines.join('\n') })
    }
  }

  const cleanedSlides = removeRepeatedHeadersFooters(slides)

  return {
    unitCount: slideFiles.length || slides.length || 1,
    unitLabel: 'slides',
    sections: cleanedSlides,
    fullText: cleanedSlides.map((s) => `${s.label}\n${s.text}`).join('\n\n'),
  }
}

function cleanSentence(s = '') {
  return s
    .replace(/\s+/g, ' ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+([.,;!?])/g, '$1')
    .trim()
}

export function extractKeyConcepts(text = '', limit = 8) {
  const counts = new Map()
  const bigrams = new Map()

  const sanitized = stripInlineNoise(text)
  const normalized = sanitized
    .replace(/[^A-Za-z0-9\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const words = normalized.split(' ').filter(Boolean)

  for (let i = 0; i < words.length; i++) {
    const w = words[i].toLowerCase()
    if (
      w.length >= 4 &&
      !STOP_WORDS.has(w) &&
      !/^\d+$/.test(w) &&
      !/\d/.test(w) // avoid course codes like cs101
    ) {
      counts.set(w, (counts.get(w) || 0) + 1)
    }
    if (i < words.length - 1) {
      const w2 = words[i + 1].toLowerCase()
      if (
        w.length >= 4 &&
        w2.length >= 4 &&
        !STOP_WORDS.has(w) &&
        !STOP_WORDS.has(w2) &&
        !/\d/.test(w) &&
        !/\d/.test(w2)
      ) {
        const phrase = `${w} ${w2}`
        bigrams.set(phrase, (bigrams.get(phrase) || 0) + 1)
      }
    }
  }

  const topBigrams = [...bigrams.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, Math.floor(limit / 2))
    .map(([phrase]) => toTitleCase(phrase))

  const topWords = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([w]) => toTitleCase(w))
    .filter((w) => !topBigrams.some((b) => b.toLowerCase().includes(w.toLowerCase())))

  return [...new Set([...topBigrams, ...topWords])].slice(0, limit)
}

function toTitleCase(str = '') {
  return str
    .split(' ')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ''))
    .join(' ')
}

export function splitIntoSentences(text = '') {
  const seen = new Set()
  return stripInlineNoise(text)
    .replace(/\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map(cleanSentence)
    .filter((s) => {
      if (!isEducationalSentence(s)) return false
      const key = s.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

function buildSummaryFromText(text = '', title = '') {
  const sentences = splitIntoSentences(text)
  if (!sentences.length) {
    return `Insufficient clean educational text detected in "${title}" to generate an automated summary.`
  }
  return sentences.slice(0, 3).join(' ')
}

function isLikelyHeading(line = '') {
  const t = line.trim()
  if (t.length < 4 || t.length > 82) return false
  if (isNoiseLine(t)) return false
  if (/^(chapter|unit|module|section|lesson|part|topic)\s+\d+/i.test(t)) return true
  if (/^\d+(\.\d+)?[\).:\-]\s+[A-Z][A-Za-z\s\-:&]+$/.test(t)) return true
  if (/^[A-Z][A-Z0-9\s\-:&]{4,60}$/.test(t) && !/[.!?]$/.test(t)) return true
  return false
}

export function analyzeDocumentStructure(fullText, fileName, unitSections = []) {
  const baseTitle = fileName.replace(/\.(pdf|docx|pptx)$/i, '').replace(/[_-]+/g, ' ').trim()
  const { cleanedLines, removedNoiseLines, removedDuplicateLines } = filterDocumentLines(fullText || '')
  const cleanText = cleanedLines.join('\n').trim()

  const rawChapters = []

  if (unitSections.length >= 2 && unitSections[0].label.startsWith('Slide')) {
    const cleanedSlides = unitSections
      .map((s) => ({
        ...s,
        text: filterDocumentLines(s.text).cleanedLines.join('\n').trim(),
      }))
      .filter((s) => s.text.length >= 25)

    const chunkSize = Math.max(1, Math.ceil(cleanedSlides.length / Math.min(5, Math.max(1, cleanedSlides.length))))
    for (let i = 0; i < cleanedSlides.length; i += chunkSize) {
      const slice = cleanedSlides.slice(i, i + chunkSize)
      const firstLine = slice[0].text.split('\n')[0]?.trim()
      const title =
        firstLine && firstLine.length <= 68 && !isNoiseLine(firstLine)
          ? firstLine
          : `${slice[0].label}–${slice[slice.length - 1].label}`
      rawChapters.push({
        title,
        content: slice.map((s) => s.text).join('\n\n'),
      })
    }
  } else {
    let current = null
    for (const line of cleanedLines) {
      if (isLikelyHeading(line)) {
        if (current && current.content.trim().length > 40) {
          rawChapters.push(current)
        }
        current = { title: line.replace(/^\d+[\).:\-]\s*/, ''), content: '' }
      } else if (current) {
        current.content += (current.content ? '\n' : '') + line
      } else {
        current = { title: `${toTitleCase(baseTitle)} — Overview`, content: line }
      }
    }
    if (current && current.content.trim().length > 20) {
      rawChapters.push(current)
    }
  }

  if (rawChapters.length === 0 && cleanText.length > 0) {
    const paragraphs = cleanText.split(/\n+/).filter((p) => p.trim().length > 30)
    if (paragraphs.length) {
      const groupCount = Math.min(3, Math.max(1, Math.ceil(paragraphs.length / 3)))
      const size = Math.max(1, Math.ceil(paragraphs.length / groupCount))
      for (let i = 0; i < paragraphs.length; i += size) {
        const body = paragraphs.slice(i, i + size).join('\n\n')
        const concepts = extractKeyConcepts(body, 2)
        rawChapters.push({
          title: concepts.length
            ? `Chapter ${rawChapters.length + 1}: ${concepts.join(' & ')}`
            : `Chapter ${rawChapters.length + 1}: ${toTitleCase(baseTitle)}`,
          content: body,
        })
      }
    }
  }

  const chapters = rawChapters.slice(0, 8).map((ch, idx) => {
    const concepts = extractKeyConcepts(ch.content, 5)
    const keyFacts = splitIntoSentences(ch.content).slice(0, 6)
    const topics = extractChapterTopics(ch.title, ch.content, concepts)
    const summary = buildSummaryFromText(ch.content, ch.title)
    return {
      id: `ch-${Date.now()}-${idx + 1}`,
      number: idx + 1,
      title: ch.title.slice(0, 75),
      summary,
      content: ch.content,
      concepts,
      topics,
      keyFacts,
      wordCount: ch.content.split(/\s+/).filter(Boolean).length,
      hasSufficientContent: keyFacts.length >= 1,
    }
  })

  const allFactsCount = chapters.reduce((s, c) => s + c.keyFacts.length, 0)
  const allConcepts = extractKeyConcepts(cleanText, 12)
  // Keep extracted topics crisp (max 4 per material) to avoid cluttering Weak Topic Analysis
  const allTopics = [...new Set(chapters.flatMap((c) => c.topics))].slice(0, 4)

  return {
    title: toTitleCase(baseTitle),
    chapters,
    concepts: allConcepts,
    topics: allTopics.length ? allTopics : [toTitleCase(baseTitle)],
    wordCount: cleanText.split(/\s+/).filter(Boolean).length,
    extractedPreview: cleanText.slice(0, 6000),
    noiseFiltered: {
      removedNoiseLines,
      removedDuplicateLines,
    },
    hasSufficientContent: allFactsCount >= 1 && cleanText.split(/\s+/).filter(Boolean).length >= 12,
  }
}

function extractChapterTopics(chapterTitle, content, concepts) {
  const candidates = []
  const cleanedTitle = chapterTitle
    .replace(/^(chapter|unit|module|section|lesson|part|slide)\s+\d+[:.\-\s]*/i, '')
    .trim()
  if (
    cleanedTitle &&
    cleanedTitle.length >= 3 &&
    cleanedTitle.length <= 42 &&
    !isNoiseLine(cleanedTitle) &&
    !/—\s*overview$/i.test(cleanedTitle)
  ) {
    candidates.push(cleanedTitle)
  }
  const combined = `${chapterTitle} ${content}`.toLowerCase()
  const knownPython = [
    'Variables',
    'Conditional Statements',
    'Functions',
    'Loops',
    'Arrays',
    'Recursion',
    'Dictionaries',
    'Strings',
    'Object-Oriented Programming',
    'Complexity Analysis',
    'Data Structures',
    'Sorting Algorithms',
  ]
  knownPython.forEach((topic) => {
    const key = topic.toLowerCase().split(' ')[0]
    if (combined.includes(key) && !candidates.includes(topic)) {
      candidates.push(topic)
    }
  })
  if (candidates.length === 0 && concepts[0]) {
    candidates.push(concepts[0])
  }
  return [...new Set(candidates)].slice(0, 2)
}

export async function parseAndAnalyzeMaterial(file, onProgress) {
  const validation = validateMaterialFile(file)
  if (!validation.valid) {
    throw new Error(validation.error)
  }

  onProgress?.({ step: 'Validating file...', percent: 15 })

  if (USE_BACKEND_MATERIAL_API) {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch(BACKEND_MATERIAL_ENDPOINT, {
      method: 'POST',
      body: formData,
    })
    if (!res.ok) throw new Error('Failed to upload study material to backend API.')
    return res.json()
  }

  const buffer = await file.arrayBuffer()
  const ext = validation.extension

  onProgress?.({ step: `Extracting text from ${ext.toUpperCase()}...`, percent: 45 })

  let extracted
  try {
    if (ext === 'pdf') {
      extracted = await extractPdfText(buffer)
    } else if (ext === 'docx') {
      extracted = await extractDocxText(buffer)
    } else {
      extracted = await extractPptxText(buffer)
    }
  } catch (err) {
    throw new Error(
      `Could not extract text from "${file.name}". ${err?.message || 'The file may be scanned/image-only or password-protected.'}`
    )
  }

  if (!extracted.fullText || extracted.fullText.trim().length < 25) {
    throw new Error(
      `Little or no readable text was found in "${file.name}". Scanned image-only PDFs require OCR (available via the FastAPI backend).`
    )
  }

  onProgress?.({ step: 'Filtering noise & identifying chapters, topics & concepts...', percent: 78 })
  await new Promise((r) => setTimeout(r, 200))

  const analysis = analyzeDocumentStructure(extracted.fullText, file.name, extracted.sections)

  if (!analysis.hasSufficientContent) {
    throw new Error(
      `"${file.name}" does not contain enough educational content after filtering URLs, headers, page numbers, and metadata.`
    )
  }

  onProgress?.({ step: 'Generating chapter summaries & syncing to memory...', percent: 100 })
  await new Promise((r) => setTimeout(r, 120))

  return {
    id: `mat-${Date.now()}`,
    fileName: file.name,
    fileType: ext.toUpperCase(),
    fileSize: file.size,
    fileSizeLabel: formatFileSize(file.size),
    unitCount: extracted.unitCount,
    unitLabel: extracted.unitLabel,
    uploadedAtISO: nowISO(),
    uploadedAt: formatDate(nowISO()),
    isSimulatedAnalysis: true,
    ...analysis,
    fullText: analysis.extractedPreview,
  }
}

export function buildSampleMaterial() {
  const sampleText = `Chapter 1: Arrays and Zero-Based Indexing
An array (implemented as a list in Python) stores an ordered collection of elements in contiguous indexed positions. Python uses zero-based indexing, meaning the very first element is located at index 0 rather than position 1. For example, in scores = [85, 92, 78, 90], scores[0] evaluates to 85 and scores[1] evaluates to 92. A common beginner mistake is confusing human 1-based position with Python's 0-based index. Negative indexing allows safe access from the end of a list, where arr[-1] always returns the final element.

Chapter 2: Array Bounds and Off-By-One Errors
The length of a list is obtained with len(arr), which counts items starting from 1. Consequently, valid positive indices run from 0 up to len(arr) - 1. Attempting to access arr[len(arr)] always raises an IndexError because no slot exists at that boundary. Off-by-one errors frequently happen inside loops when developers write range(len(arr) - 1) and accidentally skip the final element, or range(len(arr) + 1) and crash out of bounds. Python slicing arr[start:stop] includes start and excludes stop, returning exactly stop - start elements.

Chapter 3: Traversing Arrays with Loops and Enumerate
Loops allow programs to inspect, transform, or aggregate every element inside an array. When iterating over both indices and values, using enumerate(items) avoids manual counter variables and prevents off-by-one bugs. The range(start, stop) function generates a half-open sequence that excludes stop, so range(1, 5) produces 1, 2, 3, and 4. Every while loop must update its controlling variable inside the loop body so the condition eventually becomes false and terminates cleanly.`

  const analysis = analyzeDocumentStructure(sampleText, 'Python_Arrays_and_Loops_Guide.pdf', [])
  return {
    id: 'mat-sample-python-arrays',
    fileName: 'Python_Arrays_and_Loops_Guide.pdf',
    fileType: 'PDF',
    fileSize: 428120,
    fileSizeLabel: '418.1 KB',
    unitCount: 6,
    unitLabel: 'pages',
    uploadedAt: 'Dec 21, 2026',
    isSimulatedAnalysis: true,
    isSample: true,
    ...analysis,
    fullText: sampleText,
  }
}
