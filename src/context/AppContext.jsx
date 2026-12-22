import React, { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { INITIAL_STATE, STORAGE_KEY } from '../data/seedData'
import {
  applyPracticeMemoryUpdate,
  applyAssessmentMemoryUpdate,
  registerMaterialInMemory,
  retrieveMemoriesForTopic,
} from '../services/memoryEngine'
import { buildWelcomeMessage, fetchTutorStatus } from '../services/aiTutorService'
import { buildDynamicRecommendations } from '../services/recommendationEngine'
import { nowISO, formatDate, formatDateTime } from '../utils/dateTime'

const AppContext = createContext(null)

function withSyncedRecommendations(stateObj) {
  return {
    ...stateObj,
    recommendations: buildDynamicRecommendations(stateObj),
  }
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return withSyncedRecommendations(INITIAL_STATE)
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.student || !parsed.topics) {
      return withSyncedRecommendations(INITIAL_STATE)
    }
    const merged = {
      ...INITIAL_STATE,
      ...parsed,
      student: { ...INITIAL_STATE.student, ...parsed.student },
      preferences: {
        ...INITIAL_STATE.preferences,
        ...parsed.preferences,
        notifications: {
          ...INITIAL_STATE.preferences.notifications,
          ...(parsed.preferences?.notifications || {}),
        },
      },
      materials: parsed.materials ?? INITIAL_STATE.materials,
      readyQuizzes: parsed.readyQuizzes ?? INITIAL_STATE.readyQuizzes,
      assessments: parsed.assessments ?? INITIAL_STATE.assessments,
      recommendations: parsed.recommendations ?? INITIAL_STATE.recommendations,
    }
    return withSyncedRecommendations(merged)
  } catch {
    return withSyncedRecommendations(INITIAL_STATE)
  }
}

const VALID_PAGES = new Set([
  'dashboard',
  'materials',
  'assessments',
  'tutor',
  'memory',
  'weak-topics',
  'recommendations',
  'progress',
  'settings',
])

function getInitialPageFromHash() {
  try {
    const hash = window.location.hash.replace(/^#\/?/, '').trim()
    return VALID_PAGES.has(hash) ? hash : 'dashboard'
  } catch {
    return 'dashboard'
  }
}

export function AppProvider({ children }) {
  const [state, setState] = useState(loadPersistedState)
  const [activePage, setActivePage] = useState(getInitialPageFromHash)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeTutorTopic, setActiveTutorTopic] = useState('Arrays')
  const [activeTutorSubject, setActiveTutorSubject] = useState('Python Programming')
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [tutorStartInPractice, setTutorStartInPractice] = useState(false)
  const [activeQuizId, setActiveQuizId] = useState(null)
  const [memoryDiff, setMemoryDiff] = useState(null)
  const [toasts, setToasts] = useState([])
  const [tutorBackendStatus, setTutorBackendStatus] = useState({
    mode: 'simulated',
    provider: 'simulated',
    model: null,
    reachable: false,
    checked: false,
  })

  useEffect(() => {
    let active = true
    fetchTutorStatus().then((status) => {
      if (active) setTutorBackendStatus({ ...status, checked: true })
    })
    return () => {
      active = false
    }
  }, [])

  // Persist entire state to localStorage on change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch (err) {
      console.warn('Could not persist LearnLoop state:', err)
    }
  }, [state])

  const pushToast = useCallback((toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, ...toast }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, toast.duration || 4200)
  }, [])

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  useEffect(() => {
    const onHashChange = () => {
      const next = getInitialPageFromHash()
      setActivePage(next)
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = useCallback((page) => {
    const safePage = VALID_PAGES.has(page) ? page : 'dashboard'
    setActivePage(safePage)
    try {
      if (window.location.hash !== `#${safePage}`) {
        window.location.hash = safePage
      }
    } catch {
      // ignore hash write errors in restricted frames
    }
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  // Cross-page deep link into AI Tutor with automatic memory retrieval
  const openTutorForTopic = useCallback(
    (topicName, options = {}) => {
      const { startPractice = false, createNewSession = true } = options
      setActiveTutorTopic(topicName)
      setActiveTutorSubject('Python Programming')
      setTutorStartInPractice(startPractice)

      if (createNewSession) {
        const retrieved = retrieveMemoriesForTopic(state, topicName)
        const welcome = buildWelcomeMessage(state, topicName)
        const convId = `conv-${Date.now()}`
        const iso = nowISO()
        const nowStr = formatDateTime(iso)
        const newConv = {
          id: convId,
          title: `${topicName} — Adaptive Session`,
          subject: 'Python Programming',
          topic: topicName,
          isoTimestamp: iso,
          updatedAt: nowStr,
          retrievedMemoryCount: retrieved.items.length,
          messages: [welcome],
        }
        setState((prev) => ({
          ...prev,
          conversations: [newConv, ...prev.conversations],
        }))
        setActiveConversationId(convId)

        if (state.preferences.memoryEnabled) {
          pushToast({
            type: 'memory',
            title: `Memory Retrieved for ${topicName}`,
            message: retrieved.summaryLine,
          })
        }
      }

      navigate('tutor')
    },
    [state, navigate, pushToast]
  )

  const addMessageToConversation = useCallback((convId, message) => {
    const iso = nowISO()
    const nowStr = formatDateTime(iso)
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              isoTimestamp: iso,
              updatedAt: nowStr,
              messages: [...c.messages, message],
            }
          : c
      ),
    }))
  }, [])

  const startNewConversation = useCallback(
    (topicName, subjectName = 'Python Programming') => {
      const retrieved = retrieveMemoriesForTopic(state, topicName)
      const welcome = buildWelcomeMessage(state, topicName)
      const convId = `conv-${Date.now()}`
      const iso = nowISO()
      const nowStr = formatDateTime(iso)
      const newConv = {
        id: convId,
        title: `${topicName} — Memory Session`,
        subject: subjectName,
        topic: topicName,
        isoTimestamp: iso,
        updatedAt: nowStr,
        retrievedMemoryCount: retrieved.items.length,
        messages: [welcome],
      }
      setState((prev) => ({
        ...prev,
        conversations: [newConv, ...prev.conversations],
      }))
      setActiveConversationId(convId)
      setActiveTutorTopic(topicName)
      setActiveTutorSubject(subjectName)
      return convId
    },
    [state]
  )

  const clearConversationMessages = useCallback(
    (convId, topicName) => {
      const welcome = buildWelcomeMessage(state, topicName)
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === convId ? { ...c, messages: [welcome] } : c
        ),
      }))
      pushToast({
        type: 'info',
        title: 'Chat cleared',
        message: 'Started fresh with your latest retrieved memories.',
      })
    },
    [state, pushToast]
  )

  const deleteConversation = useCallback((convId) => {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.filter((c) => c.id !== convId),
    }))
    setActiveConversationId((curr) => (curr === convId ? null : curr))
  }, [])

  // ---- Study Materials Actions ----
  const addStudyMaterial = useCallback(
    (material) => {
      setState((prev) => withSyncedRecommendations(registerMaterialInMemory(prev, material)))
      pushToast({
        type: 'memory',
        title: 'Study Material Indexed',
        message: `"${material.fileName}" parsed (${material.chapters.length} chapters, ${material.concepts.length} concepts) and saved to memory.`,
        duration: 5000,
      })
    },
    [pushToast]
  )

  const deleteStudyMaterial = useCallback(
    (materialId) => {
      setState((prev) =>
        withSyncedRecommendations({
          ...prev,
          materials: (prev.materials || []).filter((m) => m.id !== materialId),
          readyQuizzes: (prev.readyQuizzes || []).filter((q) => q.materialId !== materialId),
        })
      )
      pushToast({
        type: 'info',
        title: 'Material removed',
        message: 'Deleted uploaded document and its queued quizzes.',
      })
    },
    [pushToast]
  )

  // ---- Generated Quizzes & Assessment Actions ----
  const saveGeneratedQuiz = useCallback(
    (quiz, launchNow = false) => {
      setState((prev) => ({
        ...prev,
        readyQuizzes: [quiz, ...(prev.readyQuizzes || [])],
      }))
      if (launchNow) {
        setActiveQuizId(quiz.id)
        navigate('assessments')
      }
      pushToast({
        type: 'success',
        title: 'Assessment Generated',
        message: `Created ${quiz.questionCount} grounded question(s) (${quiz.totalMarks} marks) from "${quiz.materialName}".`,
      })
    },
    [navigate, pushToast]
  )

  const launchAssessment = useCallback(
    (quizId) => {
      setActiveQuizId(quizId)
      navigate('assessments')
    },
    [navigate]
  )

  const deleteReadyQuiz = useCallback((quizId) => {
    setState((prev) => ({
      ...prev,
      readyQuizzes: (prev.readyQuizzes || []).filter((q) => q.id !== quizId),
    }))
    setActiveQuizId((curr) => (curr === quizId ? null : curr))
  }, [])

  const recordAssessmentCompletion = useCallback(
    (assessment, durationMinutes = 10) => {
      const { nextState, diff } = applyAssessmentMemoryUpdate(state, assessment, durationMinutes)
      const synced = withSyncedRecommendations(nextState)
      setState(synced)
      if (diff) {
        setMemoryDiff(diff)
        pushToast({
          type: 'success',
          title: `Assessment Evaluated & Memory Synced`,
          message: `${assessment.topic}: ${assessment.percentage}% (${assessment.earnedMarks}/${assessment.totalMarks} marks) • Mastery ${diff.accuracyBefore}% → ${diff.accuracyAfter}%`,
          duration: 6000,
        })
      }
      return diff
    },
    [state, pushToast]
  )

  // ---- Tutor Quick Practice Update ----
  const recordPracticeCompletion = useCallback(
    (topicName, answers, durationMinutes = 8) => {
      const { nextState, diff } = applyPracticeMemoryUpdate(state, {
        topicName,
        answers,
        durationMinutes,
      })
      setState(withSyncedRecommendations(nextState))
      if (diff) {
        setMemoryDiff(diff)
        pushToast({
          type: 'success',
          title: `Memory Updated: ${topicName}`,
          message: `Accuracy ${diff.accuracyBefore}% → ${diff.accuracyAfter}% • ${diff.correct}/${diff.total} correct`,
          duration: 5500,
        })
      }
      return diff
    },
    [state, pushToast]
  )

  // ---- Recommendations Actions ----
  const toggleRecommendationCompleted = useCallback(
    (recId) => {
      setState((prev) => {
        const nowStr = formatDate(nowISO())
        const updated = (prev.recommendations || []).map((r) =>
          r.id === recId
            ? {
                ...r,
                completed: !r.completed,
                completedAt: !r.completed ? nowStr : null,
              }
            : r
        )
        return {
          ...prev,
          recommendations: updated,
        }
      })
    },
    []
  )

  const togglePlannerTask = useCallback((taskId) => {
    setState((prev) => {
      const target = prev.plannerTasks.find((t) => t.id === taskId)
      if (!target) return prev
      const nextCompleted = !target.completed
      const minuteDelta = nextCompleted ? target.duration : -target.duration
      return {
        ...prev,
        student: {
          ...prev.student,
          todayMinutesCompleted: Math.max(0, prev.student.todayMinutesCompleted + minuteDelta),
        },
        plannerTasks: prev.plannerTasks.map((t) =>
          t.id === taskId ? { ...t, completed: nextCompleted } : t
        ),
      }
    })
  }, [])

  const addPlannerTask = useCallback(
    (task) => {
      const created = {
        id: `plan-${Date.now()}`,
        time: task.time || '06:30 PM',
        title: task.title,
        topic: task.topic || 'Arrays',
        duration: Number(task.duration) || 15,
        type: task.type || 'Practice',
        completed: false,
        aiReason: task.aiReason || 'Custom goal added by student.',
      }
      setState((prev) => ({
        ...prev,
        plannerTasks: [...prev.plannerTasks, created],
      }))
      pushToast({
        type: 'success',
        title: 'Study block added',
        message: `"${created.title}" added to today's planner.`,
      })
    },
    [pushToast]
  )

  const deletePlannerTask = useCallback((taskId) => {
    setState((prev) => ({
      ...prev,
      plannerTasks: prev.plannerTasks.filter((t) => t.id !== taskId),
    }))
  }, [])

  const updateStudent = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      student: { ...prev.student, ...patch },
    }))
  }, [])

  const updatePreferences = useCallback((patch) => {
    setState((prev) =>
      withSyncedRecommendations({
        ...prev,
        preferences: {
          ...prev.preferences,
          ...patch,
          notifications: patch.notifications
            ? { ...prev.preferences.notifications, ...patch.notifications }
            : prev.preferences.notifications,
        },
      })
    )
  }, [])

  const resolveWeakMemory = useCallback(
    (memoryId) => {
      setState((prev) =>
        withSyncedRecommendations({
          ...prev,
          weakMemories: prev.weakMemories.map((wm) =>
            wm.id === memoryId ? { ...wm, resolved: !wm.resolved } : wm
          ),
        })
      )
      pushToast({
        type: 'info',
        title: 'Weak memory updated',
        message: 'Mastery status saved to long-term memory.',
      })
    },
    [pushToast]
  )

  const recordTutorObservation = useCallback((topicName, observation) => {
    if (!observation) return
    const iso = nowISO()
    const nowStr = formatDateTime(iso)
    setState((prev) => ({
      ...prev,
      memoryUpdateLog: [
        {
          id: `log-obs-${Date.now()}`,
          isoTimestamp: iso,
          timestamp: nowStr,
          type: 'tutor_observation',
          topic: topicName,
          detail: observation,
          delta: 'Tutor insight logged',
        },
        ...prev.memoryUpdateLog.slice(0, 49),
      ],
    }))
  }, [])

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setState(withSyncedRecommendations(INITIAL_STATE))
    setActiveConversationId(null)
    setActiveTutorTopic('Arrays')
    setActiveQuizId(null)
    setMemoryDiff(null)
    pushToast({
      type: 'info',
      title: 'Demo data reset',
      message: 'Restored Alex Morgan’s baseline Python learning history & sample notes.',
    })
  }, [pushToast])

  return (
    <AppContext.Provider
      value={{
        state,
        activePage,
        navigate,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileMenuOpen,
        setMobileMenuOpen,
        activeTutorTopic,
        setActiveTutorTopic,
        activeTutorSubject,
        setActiveTutorSubject,
        activeConversationId,
        setActiveConversationId,
        tutorStartInPractice,
        setTutorStartInPractice,
        activeQuizId,
        setActiveQuizId,
        openTutorForTopic,
        addMessageToConversation,
        startNewConversation,
        clearConversationMessages,
        deleteConversation,
        addStudyMaterial,
        deleteStudyMaterial,
        saveGeneratedQuiz,
        launchAssessment,
        deleteReadyQuiz,
        recordAssessmentCompletion,
        recordPracticeCompletion,
        recordTutorObservation,
        tutorBackendStatus,
        setTutorBackendStatus,
        toggleRecommendationCompleted,
        togglePlannerTask,
        addPlannerTask,
        deletePlannerTask,
        updateStudent,
        updatePreferences,
        resolveWeakMemory,
        resetDemoData,
        memoryDiff,
        setMemoryDiff,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
