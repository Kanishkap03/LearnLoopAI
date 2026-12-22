/**
 * LearnLoop AI — Dynamic Study Recommendation Engine
 *
 * Generates actionable, prioritized study recommendations grounded in REAL:
 *   - Assessment results
 *   - Topic-wise weak accuracy
 *   - Repeated mistake patterns
 *   - Uploaded study materials
 *   - Learning history & preferences
 *
 * Preserves completion state of recommendations across regenerations.
 */

export function buildDynamicRecommendations(state) {
  const existingMap = new Map(
    (state.recommendations || []).map((r) => [r.key, r])
  )

  const sortedTopics = [...state.topics].sort((a, b) => a.accuracy - b.accuracy)
  const unresolvedWeak = state.weakMemories.filter((w) => !w.resolved)
  const latestAssessment = (state.assessments || [])[0]
  const prefMinutes = state.preferences?.preferredDurationMinutes || 25

  const generated = []

  // 1. Weakest topic priority recommendation
  const weakest = sortedTopics[0]
  if (weakest) {
    const weakMatches = unresolvedWeak.filter((w) => w.topic === weakest.name)
    const topMistake = weakMatches[0]
    const estMinutes = weakest.accuracy < 55 ? Math.min(prefMinutes, 20) : 15
    const key = `weak-topic-${weakest.name.toLowerCase()}`
    generated.push({
      key,
      id: existingMap.get(key)?.id || `rec-${key}`,
      priority: 'high',
      category: 'Weak Topic Revision',
      topic: weakest.name,
      accuracy: weakest.accuracy,
      estimatedMinutes: estMinutes,
      title: `Revise ${weakest.name}${topMistake ? `: ${topMistake.concept}` : ''}`,
      description: topMistake
        ? `Your ${weakest.name} accuracy is ${weakest.accuracy}% with "${topMistake.mistake}" flagged ${topMistake.occurrences}×. Review for 10 min, then take a 5-question check.`
        : `Your ${weakest.name} accuracy is currently ${weakest.accuracy}%. Spend ${estMinutes} minutes reviewing core rules and completing targeted practice.`,
      source: weakest.sourceMaterial ? `Material: ${weakest.sourceMaterial}` : 'Topic accuracy & mistake tracker',
      actionType: weakest.accuracy < 60 ? 'tutor' : 'practice',
      completed: Boolean(existingMap.get(key)?.completed),
      completedAt: existingMap.get(key)?.completedAt || null,
    })
  }

  // 2. Latest assessment follow-up (if any wrong concepts exist)
  if (latestAssessment && latestAssessment.wrongCount > 0) {
    const missedConcepts = [
      ...new Set(
        latestAssessment.results
          .filter((r) => !r.isCorrect)
          .map((r) => r.concept)
      ),
    ].slice(0, 3)
    const key = `assess-followup-${latestAssessment.id}`
    generated.push({
      key,
      id: existingMap.get(key)?.id || `rec-${key}`,
      priority: latestAssessment.percentage < 60 ? 'high' : 'medium',
      category: 'Assessment Follow-Up',
      topic: latestAssessment.topic,
      accuracy: latestAssessment.percentage,
      estimatedMinutes: 12,
      title: `Revisit ${latestAssessment.wrongCount} missed concept(s) from "${latestAssessment.title}"`,
      description: `You scored ${latestAssessment.percentage}% (${latestAssessment.earnedMarks}/${latestAssessment.totalMarks} marks). Re-check: ${missedConcepts.join(', ')}.`,
      source: `Assessment on ${latestAssessment.completedAt}`,
      actionType: 'tutor',
      completed: Boolean(existingMap.get(key)?.completed),
      completedAt: existingMap.get(key)?.completedAt || null,
    })
  }

  // 3. Repeated mistake remediation cards
  unresolvedWeak
    .filter((w) => w.occurrences >= 2 && w.topic !== weakest?.name)
    .slice(0, 2)
    .forEach((wm) => {
      const key = `mistake-${wm.id}`
      const t = state.topics.find((item) => item.name === wm.topic)
      generated.push({
        key,
        id: existingMap.get(key)?.id || `rec-${key}`,
        priority: wm.occurrences >= 3 ? 'high' : 'medium',
        category: 'Repeated Mistake Alert',
        topic: wm.topic,
        accuracy: t?.accuracy ?? 60,
        estimatedMinutes: 10,
        title: `Eliminate recurring mistake: ${wm.concept}`,
        description: `Flagged ${wm.occurrences}× — "${wm.mistake}". ${wm.remediation || 'Review with a step-by-step example.'}`,
        source: `Weak memory tracker (${wm.lastSeen})`,
        actionType: 'practice',
        completed: Boolean(existingMap.get(key)?.completed),
        completedAt: existingMap.get(key)?.completedAt || null,
      })
    })

  // 4. Needs-improvement topics (55–74%)
  sortedTopics
    .filter((t) => t.name !== weakest?.name && t.accuracy >= 55 && t.accuracy < 75)
    .slice(0, 2)
    .forEach((topic) => {
      const key = `boost-topic-${topic.name.toLowerCase()}`
      generated.push({
        key,
        id: existingMap.get(key)?.id || `rec-${key}`,
        priority: 'medium',
        category: 'Mastery Boost',
        topic: topic.name,
        accuracy: topic.accuracy,
        estimatedMinutes: 15,
        title: `Push ${topic.name} from ${topic.accuracy}% → 80%+`,
        description: topic.nextAction || `Complete a focused drill to move ${topic.name} into the Good/Strong mastery tier.`,
        source: topic.sourceMaterial ? `Material: ${topic.sourceMaterial}` : 'Learning history',
        actionType: 'practice',
        completed: Boolean(existingMap.get(key)?.completed),
        completedAt: existingMap.get(key)?.completedAt || null,
      })
    })

  // 5. Uploaded material practice prompt
  const newestMaterial = (state.materials || [])[0]
  if (newestMaterial) {
    const key = `material-quiz-${newestMaterial.id}`
    const alreadyTested = (state.assessments || []).some((a) => a.materialId === newestMaterial.id)
    generated.push({
      key,
      id: existingMap.get(key)?.id || `rec-${key}`,
      priority: alreadyTested ? 'low' : 'medium',
      category: 'Uploaded Material',
      topic: newestMaterial.topics?.[0] || weakest?.name || 'Arrays',
      accuracy: null,
      estimatedMinutes: 10,
      title: alreadyTested
        ? `Review next chapter of ${newestMaterial.fileName}`
        : `Generate questions from "${newestMaterial.fileName}"`,
      description: alreadyTested
        ? `Try a harder difficulty mix (including Descriptive Qs) from ${newestMaterial.chapters.length} extracted chapter(s).`
        : `${newestMaterial.chapters.length} chapters & ${newestMaterial.concepts.length} key concepts are ready for grounded MCQ & descriptive assessment.`,
      source: `Study Materials (${newestMaterial.fileType})`,
      actionType: 'materials',
      completed: Boolean(existingMap.get(key)?.completed),
      completedAt: existingMap.get(key)?.completedAt || null,
    })
  }

  return generated
}
