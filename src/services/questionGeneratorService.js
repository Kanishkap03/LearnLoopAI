/**
 * LearnLoop AI — Grounded Question Generator & Assessment Evaluator
 *
 * Strictly grounded in clean educational sentences extracted from uploaded
 * study materials. Rejects URLs, emails, copyright lines, page numbers,
 * malformed fragments, and insufficient content instead of inventing facts.
 *
 * Clearly labeled simulated AI generation & rubric evaluation, ready to swap
 * with FastAPI POST /api/materials/generate-questions & /api/assessments/evaluate.
 */

import { isEducationalSentence, splitIntoSentences } from './documentParserService'
import { nowISO, formatDateTime } from '../utils/dateTime'

export const USE_BACKEND_QUESTION_API = false

function escapeRegExp(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function cleanConceptCandidate(term = '') {
  const t = String(term).trim()
  if (t.length < 3) return false
  if (/(?:https?:|www\.|@|©|copyright|page|rights reserved|doi|isbn|acme|press|university)/i.test(t)) return false
  return /^[A-Za-z][A-Za-z0-9\-\s]{2,}$/.test(t)
}

function pickDistractors(target, pool) {
  const cleanTarget = target.toLowerCase()
  const uniquePool = [...new Set(pool)]
    .filter((x) => cleanConceptCandidate(x) && x.toLowerCase() !== cleanTarget)

  const genericNeutral = [
    'Secondary Process',
    'Alternative Mechanism',
    'Inverse Condition',
    'Auxiliary Parameter',
  ]

  const picks = []
  for (const item of uniquePool) {
    if (picks.length >= 3) break
    if (!picks.some((p) => p.toLowerCase() === item.toLowerCase())) {
      picks.push(item)
    }
  }
  for (const fallback of genericNeutral) {
    if (picks.length >= 3) break
    if (fallback.toLowerCase() !== cleanTarget && !picks.includes(fallback)) {
      picks.push(fallback)
    }
  }
  return picks
}

function shuffle(arr, seedOffset = 0) {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (i * 7 + seedOffset + 3) % (i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function buildNaturalFalseStatement(sentence) {
  const rules = [
    {
      pattern: /\bindex 0\b/i,
      replace: 'index 1',
      note: 'the source states index 0, not index 1',
    },
    {
      pattern: /\blen\(arr\) - 1\b/i,
      replace: 'len(arr)',
      note: 'valid indices end at len(arr) - 1, not len(arr)',
    },
    {
      pattern: /\balways\b/i,
      replace: 'never',
      note: 'the material uses "always", not "never"',
    },
    {
      pattern: /\bnever\b/i,
      replace: 'always',
      note: 'the material uses "never", not "always"',
    },
    {
      pattern: /\bexcludes\b/i,
      replace: 'includes',
      note: 'the source states it excludes rather than includes that value',
    },
    {
      pattern: /\bincludes\b/i,
      replace: 'excludes',
      note: 'the source states it includes rather than excludes that value',
    },
    {
      pattern: /\bprevents\b/i,
      replace: 'causes',
      note: 'the material explains it prevents rather than causes this issue',
    },
    {
      pattern: /\brequires\b/i,
      replace: 'forbids',
      note: 'the source states it requires rather than forbids this',
    },
    {
      pattern: /\bincreases\b/i,
      replace: 'decreases',
      note: 'the source states it increases rather than decreases',
    },
    {
      pattern: /\bdecreases\b/i,
      replace: 'increases',
      note: 'the source states it decreases rather than increases',
    },
    {
      pattern: /\bis\b/i,
      replace: 'is NOT',
      note: 'the source confirms this relationship rather than negating it',
    },
    {
      pattern: /\bare\b/i,
      replace: 'are NOT',
      note: 'the source confirms this relationship rather than negating it',
    },
    {
      pattern: /\bcan\b/i,
      replace: 'cannot',
      note: 'the source indicates it can, not cannot',
    },
    {
      pattern: /\bstores\b/i,
      replace: 'deletes',
      note: 'the source states it stores rather than deletes',
    },
    {
      pattern: /\buses\b/i,
      replace: 'avoids',
      note: 'the source states it uses rather than avoids',
    },
    {
      pattern: /\bconverts?\b/i,
      replace: 'prevents converting',
      note: 'the source describes a conversion process',
    },
  ]

  for (const rule of rules) {
    if (rule.pattern.test(sentence)) {
      return {
        statement: sentence.replace(rule.pattern, rule.replace),
        note: rule.note,
      }
    }
  }
  return null
}

function preserveLeadingCase(sentence = '') {
  if (!sentence) return ''
  // Preserve acronyms (ATP, DNA, CS101, HTML)
  if (/^[A-Z]{2,}/.test(sentence)) return sentence
  return sentence
}

/**
 * Generates strictly grounded questions from a selected material chapter & topic.
 * Throws a descriptive Error if the source lacks sufficient clean educational content.
 */
export async function generateGroundedQuestions({
  material,
  chapterId,
  topic,
  difficulty = 'Medium',
  count = 5,
  types = ['mcq', 'true_false', 'short_answer', 'descriptive'],
}) {
  await new Promise((r) => setTimeout(r, 450))

  if (!material || !material.chapters?.length) {
    throw new Error('No analyzable chapters were found in this document.')
  }

  const chapter =
    material.chapters.find((c) => c.id === chapterId) || material.chapters[0]
  const activeTypes = types.length ? types : ['mcq']
  const effectiveTopic = topic || chapter.topics?.[0] || material.topics?.[0] || chapter.title

  // Strictly extract ONLY validated, noise-free educational sentences
  const sentencePool = splitIntoSentences(chapter.content || chapter.summary)
    .filter(isEducationalSentence)

  if (sentencePool.length === 0) {
    throw new Error(
      `Insufficient educational content in "${chapter.title}" to generate valid questions. Upload a document with clear definitions, explanations, or lecture notes (URLs, copyright notices, and metadata are ignored).`
    )
  }

  const allConcepts = [...new Set([...(chapter.concepts || []), ...(material.concepts || [])])]
    .filter(cleanConceptCandidate)

  const marksByType = {
    mcq: difficulty === 'Hard' ? 2 : 1,
    true_false: 1,
    short_answer: difficulty === 'Hard' ? 3 : 2,
    descriptive: difficulty === 'Hard' ? 5 : 4,
  }

  const questions = []
  const usedSignatures = new Set()
  const warnings = []

  // Build non-duplicate question slots across available valid sentences & requested types
  const maxAttempts = count * 3
  let attempt = 0
  let typeCursor = 0

  while (questions.length < count && attempt < maxAttempts) {
    const qType = activeTypes[typeCursor % activeTypes.length]
    typeCursor++
    const sentenceIdx = attempt % sentencePool.length
    attempt++

    const sentence = preserveLeadingCase(sentencePool[sentenceIdx])
    const matchedTerm =
      allConcepts.find((c) =>
        new RegExp(`\\b${escapeRegExp(c)}\\b`, 'i').test(sentence)
      ) ||
      allConcepts.find((c) =>
        new RegExp(`\\b${escapeRegExp(c.split(' ')[0])}\\b`, 'i').test(sentence)
      ) ||
      allConcepts[questions.length % Math.max(1, allConcepts.length)] ||
      effectiveTopic

    const sig = `${qType}::${sentence.toLowerCase().slice(0, 75)}`
    if (usedSignatures.has(sig)) continue

    if (qType === 'mcq') {
      const blankPattern = new RegExp(`\\b${escapeRegExp(matchedTerm)}\\b`, 'i')
      const usesBlank = cleanConceptCandidate(matchedTerm) && blankPattern.test(sentence)
      const stem = usesBlank
        ? `Fill in the blank based on "${chapter.title}": "${sentence.replace(blankPattern, '_______')}"`
        : `According to "${chapter.title}", which concept is most closely associated with: "${sentence}"?`

      const distractors = pickDistractors(matchedTerm, allConcepts)
      const options = shuffle([matchedTerm, ...distractors], questions.length + 1)
      const correctIndex = options.indexOf(matchedTerm)

      usedSignatures.add(sig)
      questions.push({
        id: `gq-${Date.now()}-${questions.length}-mcq`,
        type: 'mcq',
        topic: effectiveTopic,
        sourceMaterialId: material.id,
        sourceMaterialName: material.fileName,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        concept: matchedTerm,
        difficulty,
        marks: marksByType.mcq,
        mistakeTag: `Incorrect recall of "${matchedTerm}" in ${effectiveTopic}`,
        question: stem,
        sourceExcerpt: sentence,
        options,
        correctIndex,
        correctAnswer: matchedTerm,
        explanation: `Grounded in ${material.fileName} (${chapter.title}): "${sentence}"`,
        isSimulated: true,
      })
    } else if (qType === 'true_false') {
      const shouldBeTrue = questions.length % 2 === 0
      let statement = sentence
      let explanation = `True — directly stated in ${material.fileName} (${chapter.title}): "${sentence}"`
      let isTrueAnswer = true

      if (!shouldBeTrue) {
        const negated = buildNaturalFalseStatement(sentence)
        if (negated) {
          statement = negated.statement
          explanation = `False — ${negated.note}. Original statement: "${sentence}"`
          isTrueAnswer = false
        } else {
          // Safe fallback: ask true statement honestly rather than awkward double negation
          isTrueAnswer = true
        }
      }

      usedSignatures.add(sig)
      questions.push({
        id: `gq-${Date.now()}-${questions.length}-tf`,
        type: 'true_false',
        topic: effectiveTopic,
        sourceMaterialId: material.id,
        sourceMaterialName: material.fileName,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        concept: matchedTerm,
        difficulty,
        marks: marksByType.true_false,
        mistakeTag: `Misjudged True/False statement on ${matchedTerm}`,
        question: `True or False: ${statement}`,
        sourceExcerpt: sentence,
        options: ['True', 'False'],
        correctIndex: isTrueAnswer ? 0 : 1,
        correctAnswer: isTrueAnswer ? 'True' : 'False',
        explanation,
        isSimulated: true,
      })
    } else if (qType === 'short_answer') {
      const keywords = extractImportantTerms(sentence, [matchedTerm, effectiveTopic]).slice(0, 4)
      if (!keywords.length) continue
      usedSignatures.add(sig)
      questions.push({
        id: `gq-${Date.now()}-${questions.length}-sa`,
        type: 'short_answer',
        topic: effectiveTopic,
        sourceMaterialId: material.id,
        sourceMaterialName: material.fileName,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        concept: matchedTerm,
        difficulty,
        marks: marksByType.short_answer,
        mistakeTag: `Incomplete short answer on ${matchedTerm}`,
        question: `In 1–2 concise sentences, explain "${matchedTerm}" based on "${chapter.title}".`,
        sourceExcerpt: sentence,
        rubricKeywords: keywords,
        modelAnswer: sentence,
        explanation: `A complete answer should cover: ${keywords.join(', ')}. Reference: "${sentence}"`,
        isSimulated: true,
      })
    } else {
      const supportSentences = sentencePool.slice(sentenceIdx, sentenceIdx + 2).join(' ')
      const keywords = extractImportantTerms(
        supportSentences,
        allConcepts.slice(0, 3)
      ).slice(0, 6)
      if (!keywords.length) continue
      usedSignatures.add(sig)
      questions.push({
        id: `gq-${Date.now()}-${questions.length}-desc`,
        type: 'descriptive',
        topic: effectiveTopic,
        sourceMaterialId: material.id,
        sourceMaterialName: material.fileName,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        concept: effectiveTopic,
        difficulty,
        marks: marksByType.descriptive,
        mistakeTag: `Missing key concepts in descriptive answer for ${effectiveTopic}`,
        question: `Explain the main ideas of "${chapter.title}" in your own words, highlighting how "${matchedTerm}" works according to your uploaded material.`,
        sourceExcerpt: supportSentences,
        rubricKeywords: keywords,
        modelAnswer: `${chapter.summary} Key detail: ${sentence}`,
        explanation: `Rubric expects coverage of: ${keywords.join(', ')}.`,
        isSimulated: true,
      })
    }
  }

  if (questions.length === 0) {
    throw new Error(
      `Could not produce valid grounded questions from "${chapter.title}". Try selecting a different chapter or uploading richer lecture notes.`
    )
  }

  if (questions.length < count) {
    warnings.push(
      `Generated ${questions.length} unique grounded question(s) instead of ${count} because "${chapter.title}" only had ${sentencePool.length} distinct valid sentence(s). No filler content was invented.`
    )
  }

  return {
    id: `quiz-${Date.now()}`,
    title: `${effectiveTopic} — ${chapter.title}`,
    materialId: material.id,
    materialName: material.fileName,
    chapterId: chapter.id,
    chapterTitle: chapter.title,
    topic: effectiveTopic,
    difficulty,
    types: activeTypes,
    questionCount: questions.length,
    totalMarks: questions.reduce((s, q) => s + q.marks, 0),
    warnings,
    isoTimestamp: nowISO(),
    createdAt: formatDateTime(nowISO()),
    isSimulated: true,
    questions,
  }
}

function extractImportantTerms(text = '', priority = []) {
  const stop = new Set([
    'that', 'with', 'from', 'this', 'have', 'when', 'where', 'which', 'their', 'about',
    'they', 'will', 'into', 'also', 'than', 'then', 'very', 'more', 'some', 'such',
    'most', 'only', 'used', 'using', 'based', 'your', 'just', 'like', 'does', 'makes',
    'always', 'never', 'often', 'every', 'because', 'between', 'inside', 'before',
    'http', 'https', 'www', 'copyright', 'page',
  ])
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\-_()\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w) && !/^\d+$/.test(w))

  const combined = [
    ...priority.filter(cleanConceptCandidate).map((p) => p.toLowerCase()),
    ...new Set(words),
  ]
  return [...new Set(combined)].filter(Boolean)
}

export function evaluateSingleAnswer(question, rawAnswer) {
  if (question.type === 'mcq' || question.type === 'true_false') {
    const pickedIdx = typeof rawAnswer === 'number' ? rawAnswer : null
    const isCorrect = pickedIdx === question.correctIndex
    return {
      questionId: question.id,
      type: question.type,
      topic: question.topic,
      concept: question.concept,
      mistakeTag: question.mistakeTag || `Needs review: ${question.concept}`,
      maxMarks: question.marks,
      awardedMarks: isCorrect ? question.marks : 0,
      isCorrect,
      unanswered: pickedIdx === null,
      evaluationMethod: 'auto_objective',
      studentAnswer: pickedIdx !== null ? question.options[pickedIdx] : 'No answer provided',
      correctAnswer: question.options[question.correctIndex],
      feedback: isCorrect
        ? `Correct! ${question.explanation}`
        : pickedIdx === null
        ? `Unanswered. Correct answer: "${question.options[question.correctIndex]}". ${question.explanation}`
        : `Incorrect. Correct answer: "${question.options[question.correctIndex]}". ${question.explanation}`,
      matchedKeywords: [],
      missingKeywords: [],
      modelAnswer: question.options[question.correctIndex],
    }
  }

  const answerText = (typeof rawAnswer === 'string' ? rawAnswer : '').trim()
  const answerLower = answerText.toLowerCase()
  const keywords = question.rubricKeywords || []

  if (!answerText) {
    return {
      questionId: question.id,
      type: question.type,
      topic: question.topic,
      concept: question.concept,
      mistakeTag: question.mistakeTag || `Incomplete answer on ${question.concept}`,
      maxMarks: question.marks,
      awardedMarks: 0,
      isCorrect: false,
      unanswered: true,
      evaluationMethod: 'simulated_ai_rubric',
      studentAnswer: 'No answer provided',
      correctAnswer: question.modelAnswer,
      feedback: `Unanswered. A model answer covers: ${keywords.join(', ')}.`,
      matchedKeywords: [],
      missingKeywords: keywords,
      modelAnswer: question.modelAnswer,
    }
  }

  const matched = keywords.filter((kw) => {
    const stem = kw.split(' ')[0].slice(0, 5)
    return answerLower.includes(kw.toLowerCase()) || (stem.length >= 4 && answerLower.includes(stem))
  })
  const missing = keywords.filter((kw) => !matched.includes(kw))

  const coverageRatio = keywords.length ? matched.length / keywords.length : 0.6
  const wordCount = answerText.split(/\s+/).filter(Boolean).length
  const minWords = question.type === 'descriptive' ? 22 : 8
  const lengthFactor = Math.min(1, wordCount / minWords)

  const compositeScore = Math.min(1, coverageRatio * 0.72 + lengthFactor * 0.28)
  const awardedMarks = Math.round(compositeScore * question.marks * 2) / 2
  const isCorrect = compositeScore >= 0.6

  const feedbackParts = []
  if (compositeScore >= 0.8) {
    feedbackParts.push('Strong AI-evaluated response covering the key ideas from your uploaded notes.')
  } else if (compositeScore >= 0.55) {
    feedbackParts.push('Good partial understanding — adding the missing concepts below will earn full marks.')
  } else {
    feedbackParts.push('Needs revision — your response missed several key ideas from the source chapter.')
  }
  if (matched.length) feedbackParts.push(`Covered concepts: ${matched.join(', ')}.`)
  if (missing.length) feedbackParts.push(`Missing/under-explained: ${missing.join(', ')}.`)

  return {
    questionId: question.id,
    type: question.type,
    topic: question.topic,
    concept: question.concept,
    mistakeTag: question.mistakeTag || `Needs review: ${question.concept}`,
    maxMarks: question.marks,
    awardedMarks,
    isCorrect,
    unanswered: false,
    evaluationMethod: 'simulated_ai_rubric',
    studentAnswer: answerText,
    correctAnswer: question.modelAnswer,
    feedback: feedbackParts.join(' '),
    matchedKeywords: matched,
    missingKeywords: missing,
    modelAnswer: question.modelAnswer,
  }
}

export async function evaluateAssessment(quiz, answerMap) {
  await new Promise((r) => setTimeout(r, 350))

  const results = quiz.questions.map((q) => evaluateSingleAnswer(q, answerMap[q.id]))
  const totalMarks = results.reduce((s, r) => s + r.maxMarks, 0)
  const earnedMarks = Math.round(results.reduce((s, r) => s + r.awardedMarks, 0) * 10) / 10
  const percentage = totalMarks > 0 ? Math.round((earnedMarks / totalMarks) * 100) : 0
  const correctCount = results.filter((r) => r.isCorrect).length
  const unansweredCount = results.filter((r) => r.unanswered).length
  const wrongCount = results.length - correctCount
  const hasSubjective = results.some((r) => r.evaluationMethod === 'simulated_ai_rubric')

  return {
    id: `assess-${Date.now()}`,
    quizId: quiz.id,
    title: quiz.title,
    materialId: quiz.materialId || null,
    materialName: quiz.materialName || 'Curated Bank',
    topic: quiz.topic,
    difficulty: quiz.difficulty,
    totalMarks,
    earnedMarks,
    percentage,
    totalQuestions: results.length,
    correctCount,
    wrongCount,
    unansweredCount,
    hasSubjective,
    isSimulatedEvaluation: hasSubjective,
    isoTimestamp: nowISO(),
    completedAt: formatDateTime(nowISO()),
    results,
  }
}
