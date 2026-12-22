/**
 * LearnLoop AI — Long-Term Learning Memory Engine
 *
 * Manages retrieval, relevance scoring, and automatic post-practice updates.
 * Architected to mirror the backend `backend/app/services/memory_service.py`
 * contract so switching to FastAPI + SQLite + Vector/RAG store requires no UI rewrites.
 */

import { getMasteryTier } from '../data/seedData'
import {
  nowISO,
  formatDate,
  formatTime,
  formatDateTime,
  addMinutesToTodayActivity,
} from '../utils/dateTime'

export function retrieveMemoriesForTopic(state, topicName) {
  if (!state.preferences.memoryEnabled) {
    return {
      enabled: false,
      topic: topicName,
      items: [],
      weakMemories: [],
      topicRecord: state.topics.find((t) => t.name === topicName) || null,
      lastSession: null,
      summaryLine: 'Long-term memory is paused in Settings. Responses are generic.',
    }
  }

  const topicRecord = state.topics.find((t) => t.name === topicName) || state.topics[0]
  const topicWeak = state.weakMemories.filter((w) => w.topic === topicRecord.name && !w.resolved)
  const relatedWeak = state.weakMemories.filter((w) => w.topic !== topicRecord.name && !w.resolved)
  const lastSession = state.sessions.find((s) => s.topic === topicRecord.name) || state.sessions[0]
  const latestAssessment = (state.assessments || []).find((a) => a.topic === topicRecord.name) || (state.assessments || [])[0]
  const matchingMaterial = (state.materials || []).find(
    (m) => m.topics?.includes(topicRecord.name) || m.title?.toLowerCase().includes(topicRecord.name.toLowerCase())
  )
  const activeRec = (state.recommendations || []).find(
    (r) => r.topic === topicRecord.name && !r.completed
  )

  const items = [
    {
      id: 'ret-1',
      label: 'Previous topic',
      value: `${topicRecord.subject} — ${topicRecord.name}`,
      source: 'learning_history',
      relevance: 0.99,
    },
    {
      id: 'ret-2',
      label: 'Previous difficulty',
      value: topicWeak[0]?.concept || topicRecord.difficulty,
      source: 'weak_topic_memory',
      relevance: topicWeak[0] ? 0.96 : 0.72,
    },
    {
      id: 'ret-3',
      label: 'Previous mistake',
      value: topicWeak[0]?.mistake || 'No unresolved repeated mistakes recorded',
      source: 'mistake_tracker',
      relevance: topicWeak[0] ? 0.95 : 0.61,
    },
    {
      id: 'ret-4',
      label: 'Previous accuracy',
      value: `${topicRecord.accuracy}% (${getMasteryTier(topicRecord.accuracy).label})`,
      source: 'performance_index',
      relevance: 0.94,
    },
  ]

  if (matchingMaterial) {
    items.push({
      id: 'ret-mat',
      label: 'Uploaded material',
      value: `${matchingMaterial.fileName} (${matchingMaterial.chapters.length} chapters)`,
      source: 'study_materials',
      relevance: 0.91,
    })
  } else if (latestAssessment) {
    items.push({
      id: 'ret-assess',
      label: 'Latest assessment',
      value: `${latestAssessment.title}: ${latestAssessment.percentage}%`,
      source: 'assessment_history',
      relevance: 0.89,
    })
  }

  if (activeRec) {
    items.push({
      id: 'ret-rec',
      label: 'Active recommendation',
      value: activeRec.title,
      source: 'recommendations',
      relevance: 0.85,
    })
  } else if (topicWeak[1]) {
    items.push({
      id: 'ret-5',
      label: 'Secondary mistake',
      value: topicWeak[1].mistake,
      source: 'mistake_tracker',
      relevance: 0.87,
    })
  } else if (relatedWeak[0]) {
    items.push({
      id: 'ret-5',
      label: 'Learning preference',
      value: `${state.preferences.explanationStyle} • ${state.preferences.examplePreference}`,
      source: 'preference_profile',
      relevance: 0.82,
    })
  }

  return {
    enabled: true,
    topic: topicRecord.name,
    items,
    weakMemories: topicWeak,
    topicRecord,
    lastSession,
    latestAssessment,
    matchingMaterial,
    activeRec,
    summaryLine: topicWeak[0]
      ? `Retrieved ${items.length} memories: ${topicRecord.name} (${topicRecord.accuracy}%), struggling with ${topicWeak[0].concept}.`
      : `Retrieved ${items.length} memories: ${topicRecord.name} (${topicRecord.accuracy}%) — ${getMasteryTier(topicRecord.accuracy).label} mastery.`,
  }
}

/**
 * Registers newly uploaded study material topics into Long-Term Memory and Weak Topic Analysis.
 */
export function registerMaterialInMemory(state, material) {
  const iso = nowISO()
  const nowStr = formatDateTime(iso)
  const todayDate = formatDate(iso)

  const updatedTopics = [...state.topics]
  const addedTopicNames = []

  ;(material.topics || []).forEach((tName) => {
    const clean = (tName || '').trim()
    if (!clean) return
    const exists = updatedTopics.find((t) => t.name.toLowerCase() === clean.toLowerCase())
    if (!exists) {
      updatedTopics.push({
        id: `topic-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
        name: clean,
        subject: 'Uploaded Material',
        accuracy: 50,
        previousAccuracy: 50,
        difficulty: 'Intermediate',
        completedLessons: 0,
        totalLessons: Math.max(1, material.chapters.length),
        sessionsCount: 0,
        minutesSpent: 0,
        lastStudied: todayDate,
        status: 'in_progress',
        untested: true,
        sourceMaterial: material.fileName,
        summary: `Indexed from "${material.fileName}". Not yet assessed — take a grounded quiz to calibrate mastery.`,
        commonMistakes: [],
        nextAction: `Generate & attempt a quiz from "${material.fileName}".`,
      })
      addedTopicNames.push(clean)
    } else if (!exists.sourceMaterial) {
      const idx = updatedTopics.indexOf(exists)
      updatedTopics[idx] = { ...exists, sourceMaterial: material.fileName }
    }
  })

  const logEntry = {
    id: `log-mat-${Date.now()}`,
    isoTimestamp: iso,
    timestamp: nowStr,
    type: 'material_indexed',
    topic: material.topics?.[0] || material.title,
    detail: `Indexed "${material.fileName}" (${material.chapters.length} chapters, ${material.concepts.length} key concepts).${
      addedTopicNames.length ? ` Added topic(s): ${addedTopicNames.join(', ')}.` : ''
    }`,
    delta: `${material.fileType} stored in memory`,
  }

  return {
    ...state,
    materials: [material, ...(state.materials || [])],
    topics: updatedTopics,
    memoryUpdateLog: [logEntry, ...state.memoryUpdateLog],
  }
}

/**
 * Updates long-term memory, weak topics, charts, sessions, and streak after an evaluated assessment.
 */
export function applyAssessmentMemoryUpdate(state, assessment, durationMinutes = 10) {
  const answers = assessment.results.map((r) => ({
    concept: r.concept,
    mistakeTag: r.mistakeTag,
    isCorrect: r.isCorrect,
    selectedText: r.studentAnswer,
    correctText: r.correctAnswer,
    memoryTip: r.feedback,
  }))

  // Ensure topic exists (for custom uploaded-material topics)
  let baseState = state
  const exists = state.topics.some((t) => t.name === assessment.topic)
  if (!exists) {
    baseState = {
      ...state,
      topics: [
        ...state.topics,
        {
          id: `topic-${assessment.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
          name: assessment.topic,
          subject: 'Uploaded Material',
          accuracy: 50,
          previousAccuracy: 50,
          difficulty: assessment.difficulty || 'Intermediate',
          completedLessons: 0,
          totalLessons: 3,
          sessionsCount: 0,
          minutesSpent: 0,
          lastStudied: 'Today',
          status: 'in_progress',
          sourceMaterial: assessment.materialName,
          summary: `Added from assessment "${assessment.title}".`,
          commonMistakes: [],
          nextAction: 'Review missed concepts and retry.',
        },
      ],
    }
  }

  const { nextState, diff } = applyPracticeMemoryUpdate(baseState, {
    topicName: assessment.topic,
    answers,
    durationMinutes,
    overrideScore: assessment.percentage,
    sessionMode: assessment.hasSubjective ? 'Mixed Assessment (AI Rubric)' : 'Objective Assessment',
    materialName: assessment.materialName,
  })

  // Attach full assessment record
  return {
    nextState: {
      ...nextState,
      assessments: [assessment, ...(baseState.assessments || [])],
    },
    diff,
  }
}

/**
 * Computes the automatic state transition after a completed practice session.
 * Returns { nextState, diff } so the UI can show a live "Before → After" memory diff.
 */
export function applyPracticeMemoryUpdate(state, payload) {
  const {
    topicName,
    answers,
    durationMinutes = 8,
    overrideScore = null,
    sessionMode = 'Adaptive Practice',
    materialName = null,
  } = payload
  const total = answers.length
  const correct = answers.filter((a) => a.isCorrect).length
  const sessionScore =
    overrideScore !== null
      ? Math.max(0, Math.min(100, Math.round(overrideScore)))
      : total > 0
      ? Math.round((correct / total) * 100)
      : 0
  const wrongAnswers = answers.filter((a) => !a.isCorrect)

  const topicBefore = state.topics.find((t) => t.name === topicName)
  if (!topicBefore) return { nextState: state, diff: null }

  // Weighted moving mastery update (first real assessment sets baseline directly)
  const newAccuracy = topicBefore.untested
    ? Math.max(0, Math.min(100, sessionScore))
    : Math.max(
        10,
        Math.min(100, Math.round(topicBefore.accuracy * 0.45 + sessionScore * 0.55))
      )
  const accuracyDelta = topicBefore.untested ? 0 : newAccuracy - topicBefore.accuracy
  const nowDate = new Date()
  const iso = nowDate.toISOString()
  const formattedDate = formatDate(nowDate)
  const formattedTime = formatTime(nowDate)

  const tierBefore = getMasteryTier(topicBefore.accuracy)
  const tierAfter = getMasteryTier(newAccuracy)

  // Update weak memories: increment repeated mistakes, mark mastered ones resolved on perfect score
  const updatedWeakMemories = state.weakMemories.map((wm) => {
    if (wm.topic !== topicName) return wm
    const matchedWrong = wrongAnswers.some((wa) => wa.mistakeTag === wm.mistake)
    if (matchedWrong) {
      return {
        ...wm,
        occurrences: wm.occurrences + 1,
        lastSeen: formattedDate,
        severity: wm.occurrences + 1 >= 3 ? 'high' : 'medium',
        resolved: false,
      }
    }
    const testedConceptCorrectly = answers.some(
      (a) => a.isCorrect && (a.mistakeTag === wm.mistake || a.concept === wm.concept)
    )
    if (testedConceptCorrectly && sessionScore >= 80) {
      return {
        ...wm,
        understandingLevel: 'Improving',
        resolved: sessionScore === 100,
      }
    }
    return wm
  })

  const newMistakesAdded = []
  wrongAnswers.forEach((wa) => {
    const exists = updatedWeakMemories.some(
      (wm) => wm.topic === topicName && wm.mistake === wa.mistakeTag
    )
    if (!exists && wa.mistakeTag) {
      const created = {
        id: `wm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        topic: topicName,
        concept: wa.concept,
        mistake: wa.mistakeTag,
        incorrectExample: `Answered "${wa.selectedText}" instead of "${wa.correctText}"`,
        occurrences: 1,
        severity: 'medium',
        lastSeen: formattedDate,
        understandingLevel: 'Needs Revision',
        resolved: false,
        remediation: wa.memoryTip || 'Review concept with step-by-step example.',
      }
      updatedWeakMemories.unshift(created)
      newMistakesAdded.push(created.mistake)
    }
  })

  const unresolvedMistakesForTopic = updatedWeakMemories
    .filter((w) => w.topic === topicName && !w.resolved)
    .map((w) => w.mistake)

  const newSummary =
    sessionScore >= 80
      ? `Strong recent session (${sessionScore}%). Understanding is improving steadily.`
      : sessionScore >= 60
      ? `Progressing (${sessionScore}%). Revisit ${wrongAnswers[0]?.concept || topicName} to lock it in.`
      : `Needs focused revision (${sessionScore}%). Focus on ${wrongAnswers[0]?.concept || topicName} before moving on.`

  const updatedTopics = state.topics.map((t) => {
    if (t.name !== topicName) return t
    return {
      ...t,
      previousAccuracy: t.untested ? sessionScore : t.accuracy,
      accuracy: t.untested ? sessionScore : newAccuracy,
      untested: false,
      sessionsCount: t.sessionsCount + 1,
      minutesSpent: t.minutesSpent + durationMinutes,
      completedLessons: sessionScore >= 60 ? Math.min(t.totalLessons, t.completedLessons + 1) : t.completedLessons,
      lastStudiedISO: iso,
      lastStudied: formattedDate,
      status: (t.untested ? sessionScore : newAccuracy) >= 80 ? 'completed' : (t.untested ? sessionScore : newAccuracy) >= 55 ? 'in_progress' : 'needs_revision',
      summary: newSummary,
      commonMistakes: unresolvedMistakesForTopic,
    }
  })

  const newSession = {
    id: `sess-${Date.now()}`,
    isoTimestamp: iso,
    date: formattedDate,
    time: formattedTime,
    subject: topicBefore.subject,
    topic: topicName,
    durationMinutes,
    quizScore: sessionScore,
    questionsAnswered: total,
    correctAnswers: correct,
    mode: sessionMode,
    materialName,
    summary: newSummary,
    mistakesCaptured: wrongAnswers.map((w) => w.mistakeTag).filter(Boolean),
  }

  const logEntry = {
    id: `log-${Date.now()}`,
    isoTimestamp: iso,
    timestamp: `${formattedDate} • ${formattedTime}`,
    type: accuracyDelta >= 0 ? 'mastery_up' : 'mistake_recorded',
    topic: topicName,
    detail: `Adaptive practice completed (${correct}/${total} correct). ${
      wrongAnswers.length > 0
        ? `Tracked ${wrongAnswers.length} mistake(s) for future tutoring.`
        : 'Zero mistakes! Mastery boosted.'
    }`,
    delta: `Accuracy: ${topicBefore.accuracy}% → ${newAccuracy}%`,
  }

  // Update weekly activity for TODAY's actual calendar date (IST) instead of hardcoded Sunday
  const updatedWeekly = addMinutesToTodayActivity(
    state.weeklyActivity,
    durationMinutes,
    sessionScore,
    nowDate
  )

  // Update achievements progress
  const arraysTopic = updatedTopics.find((t) => t.name === 'Arrays')
  const updatedAchievements = state.achievements.map((ach) => {
    if (ach.id === 'ach-4' && arraysTopic) {
      const pct = Math.min(100, Math.round((arraysTopic.accuracy / 75) * 100))
      return {
        ...ach,
        progress: pct,
        unlocked: arraysTopic.accuracy >= 75,
        date: arraysTopic.accuracy >= 75 ? formattedDate : 'In progress',
      }
    }
    if (ach.id === 'ach-5' && topicName === 'Arrays') {
      const unlocked = ach.unlocked || sessionScore === 100
      return {
        ...ach,
        progress: unlocked ? 100 : Math.max(ach.progress, sessionScore),
        unlocked,
        date: unlocked ? formattedDate : 'In progress',
      }
    }
    return ach
  })

  // Update planner items matching this topic
  const updatedPlanner = state.plannerTasks.map((task) =>
    task.topic === topicName && task.type === 'Practice' && !task.completed
      ? { ...task, completed: true }
      : task
  )

  const nextState = {
    ...state,
    student: {
      ...state.student,
      totalStudyHours: Number((state.student.totalStudyHours + durationMinutes / 60).toFixed(1)),
      todayMinutesCompleted: state.student.todayMinutesCompleted + durationMinutes,
    },
    topics: updatedTopics,
    weakMemories: updatedWeakMemories,
    sessions: [newSession, ...state.sessions],
    memoryUpdateLog: [logEntry, ...state.memoryUpdateLog],
    weeklyActivity: updatedWeekly,
    quizHistory: [
      ...state.quizHistory,
      {
        label: `${topicName.slice(0, 3)} ${state.sessions.length + 1}`,
        short: topicName.slice(0, 3),
        score: sessionScore,
        period: 'weekly',
      },
    ],
    achievements: updatedAchievements,
    plannerTasks: updatedPlanner,
  }

  const diff = {
    topic: topicName,
    sessionScore,
    correct,
    total,
    accuracyBefore: topicBefore.accuracy,
    accuracyAfter: newAccuracy,
    accuracyDelta,
    understandingBefore: tierBefore.understanding,
    understandingAfter: tierAfter.understanding,
    mistakesCaptured: wrongAnswers.map((w) => w.mistakeTag).filter(Boolean),
    newMistakesAdded,
    sessionSummary: newSummary,
    timestamp: `${formattedDate} • ${formattedTime}`,
  }

  return { nextState, diff }
}

export function getOverallProgress(topics) {
  const assessed = topics.filter((t) => !t.untested)
  const pool = assessed.length ? assessed : topics
  if (!pool.length) return 0
  const sum = pool.reduce((acc, t) => acc + t.accuracy, 0)
  return Math.round(sum / pool.length)
}

export function getCompletedTopicsCount(topics) {
  return topics.filter((t) => !t.untested && (t.accuracy >= 75 || t.completedLessons >= t.totalLessons)).length
}

export function getPrimaryWeakTopic(topics) {
  const assessed = topics.filter((t) => !t.untested)
  const pool = assessed.length ? assessed : topics
  return [...pool].sort((a, b) => a.accuracy - b.accuracy)[0]
}
