import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Send,
  Brain,
  Sparkles,
  Trash2,
  Plus,
  History,
  MessageSquare,
  ListChecks,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  ArrowRight,
  RotateCcw,
  Bot,
  X,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { SUBJECTS, PRACTICE_BANK, getMasteryTier } from '../data/seedData'
import { retrieveMemoriesForTopic } from '../services/memoryEngine'
import {
  generateTutorResponse,
  fetchTutorStatus,
  SUGGESTED_QUESTIONS_BY_TOPIC,
} from '../services/aiTutorService'
import { nowISO, formatTime } from '../utils/dateTime'
import { CodeBlock } from '../components/common/CodeBlock'
import { Badge } from '../components/common/Badge'

function renderRichText(text) {
  const paragraphs = text.split('\n')
  return paragraphs.map((line, pIdx) => {
    if (!line.trim()) return <div key={pIdx} className="h-1.5" />
    // Simple inline bold **...** and code `...` parser
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    return (
      <p key={pIdx} className="leading-relaxed">
        {parts.map((part, i) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={i} className="font-semibold text-[#111C45]">
                {part.slice(2, -2)}
              </strong>
            )
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code
                key={i}
                className="font-mono text-[12px] bg-[#F2F0FF] text-[#3F4EC7] px-1.5 py-0.5 rounded-md border border-[#E3DEFF]"
              >
                {part.slice(1, -1)}
              </code>
            )
          }
          return <React.Fragment key={i}>{part}</React.Fragment>
        })}
      </p>
    )
  })
}

export function TutorPage() {
  const {
    state,
    activeTutorTopic,
    setActiveTutorTopic,
    activeTutorSubject,
    setActiveTutorSubject,
    activeConversationId,
    setActiveConversationId,
    tutorStartInPractice,
    setTutorStartInPractice,
    addMessageToConversation,
    startNewConversation,
    clearConversationMessages,
    deleteConversation,
    recordPracticeCompletion,
    recordTutorObservation,
    tutorBackendStatus,
    setTutorBackendStatus,
  } = useApp()

  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [chatError, setChatError] = useState(null)
  const [showMemories, setShowMemories] = useState(state.preferences.showRetrievedStrip)
  const [showHistoryMobile, setShowHistoryMobile] = useState(false)
  const [mode, setMode] = useState('chat') // 'chat' | 'practice'
  const submittingRef = useRef(false)

  // Interactive Practice Quiz state
  const [practiceIndex, setPracticeIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState(null)
  const [answeredCurrent, setAnsweredCurrent] = useState(false)
  const [practiceAnswers, setPracticeAnswers] = useState([])
  const [practiceFinished, setPracticeFinished] = useState(false)
  const [lastDiff, setLastDiff] = useState(null)
  const [practiceStartTime, setPracticeStartTime] = useState(Date.now())

  const chatEndRef = useRef(null)

  // Ensure an active conversation exists
  const activeConversation = useMemo(() => {
    if (activeConversationId) {
      const found = state.conversations.find((c) => c.id === activeConversationId)
      if (found) return found
    }
    return state.conversations[0] || null
  }, [state.conversations, activeConversationId])

  useEffect(() => {
    if (!activeConversation && state.conversations.length === 0) {
      startNewConversation(activeTutorTopic, activeTutorSubject)
    } else if (activeConversation && !activeConversationId) {
      setActiveConversationId(activeConversation.id)
      setActiveTutorTopic(activeConversation.topic)
    }
  }, [activeConversation, activeConversationId, state.conversations.length])

  useEffect(() => {
    if (tutorStartInPractice) {
      startPracticeMode(activeTutorTopic)
      setTutorStartInPractice(false)
    }
  }, [tutorStartInPractice, activeTutorTopic])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation?.messages?.length, isTyping, mode])

  const retrieved = useMemo(
    () => retrieveMemoriesForTopic(state, activeTutorTopic),
    [state, activeTutorTopic]
  )

  const suggestedQuestions =
    SUGGESTED_QUESTIONS_BY_TOPIC[activeTutorTopic] || SUGGESTED_QUESTIONS_BY_TOPIC.Arrays

  const currentSubjectObj =
    SUBJECTS.find((s) => s.name === activeTutorSubject) || SUBJECTS[0]

  const practiceQuestions =
    PRACTICE_BANK[activeTutorTopic] || PRACTICE_BANK.Arrays

  const startPracticeMode = (topicName = activeTutorTopic) => {
    setActiveTutorTopic(topicName)
    setMode('practice')
    setPracticeIndex(0)
    setSelectedOption(null)
    setAnsweredCurrent(false)
    setPracticeAnswers([])
    setPracticeFinished(false)
    setLastDiff(null)
    setPracticeStartTime(Date.now())
  }

  const handleTopicChange = (newTopic) => {
    setActiveTutorTopic(newTopic)
    setMode('chat')
    startNewConversation(newTopic, activeTutorSubject)
  }

  const handleSubjectChange = (newSubject) => {
    setActiveTutorSubject(newSubject)
    const subj = SUBJECTS.find((s) => s.name === newSubject)
    if (subj && !subj.topics.includes(activeTutorTopic)) {
      const nextTopic = subj.topics[0]
      setActiveTutorTopic(nextTopic)
      startNewConversation(nextTopic, newSubject)
    }
  }

  useEffect(() => {
    let active = true
    fetchTutorStatus().then((status) => {
      if (active) setTutorBackendStatus({ ...status, checked: true })
    })
    return () => {
      active = false
    }
  }, [setTutorBackendStatus])

  const handleSend = async (customText, options = {}) => {
    const { isRetry = false, retryHistory = null, retryConvId = null } = options
    const text = (customText ?? input).trim()
    if (!text || isTyping || submittingRef.current) return
    submittingRef.current = true
    setChatError(null)

    let convId = retryConvId || activeConversation?.id
    if (!convId) {
      convId = startNewConversation(activeTutorTopic, activeTutorSubject)
    }

    setMode('chat')
    if (!isRetry) setInput('')

    const priorHistory = retryHistory ?? (activeConversation?.messages || [])
    if (!isRetry) {
      const msgIso = nowISO()
      const userMsg = {
        id: `user-${Date.now()}`,
        role: 'user',
        isoTimestamp: msgIso,
        timestamp: formatTime(msgIso),
        text,
      }
      addMessageToConversation(convId, userMsg)
    }
    setIsTyping(true)

    try {
      const requireRealAI = tutorBackendStatus.mode === 'real'
      const aiMsg = await generateTutorResponse(state, activeTutorTopic, text, priorHistory, {
        requireRealAI,
      })
      addMessageToConversation(convId, aiMsg)
      if (aiMsg.learningObservation) {
        recordTutorObservation(activeTutorTopic, aiMsg.learningObservation)
      }
    } catch (err) {
      setChatError({
        message: err?.message || 'Unable to get a response from the AI Tutor backend.',
        retryText: text,
        retryHistory: priorHistory,
        retryConvId: convId,
      })
    } finally {
      setIsTyping(false)
      submittingRef.current = false
    }
  }

  const handleSubmitPracticeAnswer = () => {
    if (selectedOption === null || answeredCurrent) return
    const q = practiceQuestions[practiceIndex]
    const isCorrect = selectedOption === q.correctIndex
    setAnsweredCurrent(true)
    setPracticeAnswers((prev) => [
      ...prev,
      {
        questionId: q.id,
        concept: q.concept,
        mistakeTag: q.mistakeTag,
        memoryTip: q.memoryTip,
        selectedText: q.options[selectedOption],
        correctText: q.options[q.correctIndex],
        isCorrect,
      },
    ])
  }

  const handleNextPracticeQuestion = () => {
    if (practiceIndex + 1 < practiceQuestions.length) {
      setPracticeIndex((i) => i + 1)
      setSelectedOption(null)
      setAnsweredCurrent(false)
    } else {
      const elapsedMin = Math.max(3, Math.round((Date.now() - practiceStartTime) / 60000) || 6)
      const diff = recordPracticeCompletion(activeTutorTopic, practiceAnswers, elapsedMin)
      setLastDiff(diff)
      setPracticeFinished(true)

      // Also log a summary AI bubble in the active chat thread
      if (activeConversation?.id && diff) {
        const quizIso = nowISO()
        addMessageToConversation(activeConversation.id, {
          id: `ai-quiz-${Date.now()}`,
          role: 'assistant',
          isoTimestamp: quizIso,
          timestamp: formatTime(quizIso),
          isSimulated: true,
          memoryUsed: [
            `Auto-update saved: ${diff.topic}`,
            `Accuracy: ${diff.accuracyBefore}% → ${diff.accuracyAfter}%`,
          ],
          text: `Nice work finishing your **${diff.topic}** practice! You scored **${diff.correct}/${diff.total} (${diff.sessionScore}%)**.\n\nI automatically updated your long-term memory (**${diff.accuracyBefore}% → ${diff.accuracyAfter}%**). ${
            diff.mistakesCaptured.length > 0
              ? `I flagged **${diff.mistakesCaptured[0]}** so we can revisit it in your next session.`
              : 'Zero mistakes recorded — fantastic progress!'
          }`,
        })
      }
    }
  }

  const currentQuestion = practiceQuestions[practiceIndex]
  const topicTier = getMasteryTier(retrieved.topicRecord?.accuracy ?? 40)

  const historyList = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#5368E7]" />
          <h3 className="text-sm font-bold text-[#111C45]">History</h3>
        </div>
        <button
          type="button"
          onClick={() => {
            startNewConversation(activeTutorTopic, activeTutorSubject)
            setMode('chat')
            setShowHistoryMobile(false)
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F2F0FF] hover:bg-[#E3DEFF] text-[#5368E7] text-[11px] font-semibold transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          New
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {state.conversations.map((conv) => {
          const isActive = activeConversation?.id === conv.id
          return (
            <div
              key={conv.id}
              onClick={() => {
                setActiveConversationId(conv.id)
                setActiveTutorTopic(conv.topic)
                setActiveTutorSubject(conv.subject)
                setMode('chat')
                setShowHistoryMobile(false)
              }}
              className={`group rounded-xl p-3 cursor-pointer border transition-all ${
                isActive
                  ? 'bg-[#F2F0FF] border-[#C9C1FF]'
                  : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p
                  className={`text-xs font-semibold truncate ${
                    isActive ? 'text-[#5368E7]' : 'text-[#111C45]'
                  }`}
                >
                  {conv.title}
                </p>
                {state.conversations.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteConversation(conv.id)
                    }}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity"
                    aria-label="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between mt-1.5 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Brain className="w-3 h-3 text-[#5368E7]" />
                  {conv.retrievedMemoryCount} mem
                </span>
                <span>{conv.messages.length} msgs</span>
              </div>
            </div>
          )
        })}
      </div>

      {/* API Readiness Footnote */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/70 text-[10.5px] text-slate-500 leading-relaxed">
        <p className="font-semibold text-[#111C45]">FastAPI Adapter Ready</p>
        <p className="font-mono text-[10px] text-[#5368E7] mt-0.5">POST /api/tutor/chat</p>
      </div>
    </div>
  )

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      {/* Desktop Conversation History Sidebar */}
      <aside className="hidden xl:flex xl:col-span-3 card-surface h-[calc(100vh-195px)] min-h-[580px] max-h-[820px] flex-col overflow-hidden sticky top-[120px]">
        {historyList}
      </aside>

      {/* Main Tutor Workspace */}
      <section className="xl:col-span-9 card-surface flex flex-col min-h-[600px] h-[calc(100vh-195px)] max-h-[820px] overflow-hidden">
        {/* Controls Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile History Button */}
            <button
              type="button"
              onClick={() => setShowHistoryMobile(true)}
              className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#111C45]"
            >
              <History className="w-3.5 h-3.5" />
              <span>History</span>
            </button>

            {/* Subject Select */}
            <select
              value={activeTutorSubject}
              onChange={(e) => handleSubjectChange(e.target.value)}
              className="text-xs font-semibold text-[#111C45] bg-[#F6F7FB] border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
              aria-label="Select subject"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>

            {/* Topic Select */}
            <select
              value={activeTutorTopic}
              onChange={(e) => handleTopicChange(e.target.value)}
              className="text-xs font-semibold text-[#5368E7] bg-[#F2F0FF] border border-[#DCD6FF] rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30"
              aria-label="Select topic"
            >
              {[
                ...new Set([
                  ...currentSubjectObj.topics,
                  ...state.topics.map((item) => item.name),
                ]),
              ].map((t) => {
                const rec = state.topics.find((item) => item.name === t)
                return (
                  <option key={t} value={t}>
                    {t} ({rec?.accuracy ?? 0}%)
                  </option>
                )
              })}
            </select>

            <Badge
              variant={
                topicTier.key === 'strong'
                  ? 'strong'
                  : topicTier.key === 'good'
                  ? 'good'
                  : topicTier.key === 'needs_improvement'
                  ? 'warn'
                  : 'weak'
              }
              dot
            >
              {retrieved.topicRecord?.accuracy ?? 40}% Mastery
            </Badge>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switch */}
            <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
              <button
                type="button"
                onClick={() => setMode('chat')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'chat'
                    ? 'bg-white text-[#111C45] shadow-sm'
                    : 'text-slate-500 hover:text-[#111C45]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chat</span>
              </button>
              <button
                type="button"
                onClick={() => startPracticeMode(activeTutorTopic)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  mode === 'practice'
                    ? 'bg-[#5368E7] text-white shadow-sm'
                    : 'text-slate-500 hover:text-[#111C45]'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Practice Questions</span>
              </button>
            </div>

            {mode === 'chat' && activeConversation && (
              <button
                type="button"
                onClick={() => clearConversationMessages(activeConversation.id, activeTutorTopic)}
                title="Clear chat"
                className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 border border-transparent hover:border-red-100 transition-colors"
                aria-label="Clear chat"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Retrieved Long-Term Memory Strip */}
        <div className="bg-gradient-to-r from-[#F2F0FF] to-[#F7F6FF] border-b border-[#E3DEFF] px-4 sm:px-5 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMemories((s) => !s)}
              className="flex items-center gap-2 text-left text-xs font-semibold text-[#111C45]"
            >
              <span className="w-6 h-6 rounded-lg bg-[#5368E7] text-white flex items-center justify-center shrink-0">
                <Brain className="w-3.5 h-3.5" />
              </span>
              <span>
                {retrieved.enabled
                  ? `Retrieved ${retrieved.items.length} Memories for ${activeTutorTopic}`
                  : 'Long-Term Memory Paused (Generic Mode)'}
              </span>
              {showMemories ? (
                <ChevronUp className="w-4 h-4 text-[#5368E7]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#5368E7]" />
              )}
            </button>
            {tutorBackendStatus.mode === 'real' ? (
              <Badge variant="strong" className="hidden sm:inline-flex" dot>
                Real AI Mode{tutorBackendStatus.model ? ` • ${tutorBackendStatus.model}` : ''}
              </Badge>
            ) : (
              <Badge variant="simulated" className="hidden sm:inline-flex">
                <Sparkles className="w-3 h-3" />
                Simulated Mode
              </Badge>
            )}
          </div>

          {showMemories && retrieved.enabled && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-2.5">
              {retrieved.items.slice(0, 4).map((mem, idx) => (
                <div
                  key={mem.id}
                  className="bg-white/90 border border-[#DDD7FF] rounded-xl px-3 py-2 text-[11px]"
                >
                  <p className="font-bold text-[#5368E7]">
                    {idx + 1}. {mem.label}
                  </p>
                  <p className="text-[#111C45] font-medium mt-0.5 line-clamp-2">{mem.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Body: Chat OR Practice Mode */}
        {mode === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 bg-[#FAFBFD]">
              {activeConversation?.messages.map((msg) => {
                const isAI = msg.role === 'assistant'
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isAI ? 'items-start' : 'items-start justify-end'}`}
                  >
                    {isAI && (
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#111C45] to-[#5368E7] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Bot className="w-4.5 h-4.5" />
                      </div>
                    )}

                    <div
                      className={`max-w-[88%] sm:max-w-[78%] space-y-1.5 ${
                        isAI ? '' : 'items-end flex flex-col'
                      }`}
                    >
                      <div
                        className={`rounded-2xl px-4 py-3.5 text-[13.5px] ${
                          isAI
                            ? 'bg-white border border-slate-200/80 text-slate-700 shadow-sm rounded-tl-md'
                            : 'bg-[#5368E7] text-white shadow-md shadow-[#5368E7]/20 rounded-tr-md'
                        }`}
                      >
                        {isAI && (
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2 pb-1.5 border-b border-slate-100">
                            <span className="text-[11px] font-bold text-[#111C45] flex items-center gap-1.5">
                              LearnLoop AI Tutor
                              {msg.isSimulated ? (
                                <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[9.5px] font-semibold">
                                  Simulated AI
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9.5px] font-semibold">
                                  Live Gemini AI{msg.model ? ` • ${msg.model}` : ''}
                                </span>
                              )}
                            </span>
                            {msg.memoryUsed && msg.memoryUsed.length > 0 && (
                              <span className="text-[10px] font-medium text-[#5368E7] bg-[#F2F0FF] px-2 py-0.5 rounded-full">
                                Memory-adapted
                              </span>
                            )}
                          </div>
                        )}

                        <div className={`space-y-1.5 ${isAI ? '' : 'text-white'}`}>
                          {isAI ? renderRichText(msg.text) : <p className="leading-relaxed">{msg.text}</p>}
                        </div>

                        {isAI && msg.code && <CodeBlock code={msg.code} language="python" />}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 px-1 text-[10.5px] text-slate-400">
                        <span>{msg.timestamp}</span>
                        {isAI && msg.memoryUsed && msg.memoryUsed.length > 0 && (
                          <span className="text-[#5368E7]/80 truncate max-w-[340px]">
                            • Used: {msg.memoryUsed[0]}
                          </span>
                        )}
                      </div>
                    </div>

                    {!isAI && (
                      <div className="w-8 h-8 rounded-full bg-[#111C45] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {state.student.avatarInitials}
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Typing indicator */}
              {isTyping && (
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#111C45] to-[#5368E7] text-white flex items-center justify-center shrink-0">
                    <Bot className="w-4.5 h-4.5" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-md px-4 py-3.5 shadow-sm">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        Personalising from memory
                      </span>
                      <span className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5368E7] typing-dot" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5368E7] typing-dot" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#5368E7] typing-dot" />
                      </span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested Questions + Input Composer */}
            <div className="p-3.5 sm:p-4 bg-white border-t border-slate-100 space-y-3">
              {chatError && (
                <div
                  role="alert"
                  className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-950 animate-fade-in"
                >
                  <span className="leading-relaxed">
                    {typeof chatError === 'string' ? chatError : chatError.message}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {typeof chatError === 'object' && chatError.retryText && (
                      <button
                        type="button"
                        disabled={isTyping}
                        onClick={() =>
                          handleSend(chatError.retryText, {
                            isRetry: true,
                            retryHistory: chatError.retryHistory,
                            retryConvId: chatError.retryConvId,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#5368E7] hover:bg-[#4256D4] disabled:opacity-50 text-white font-semibold transition-colors"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setChatError(null)}
                      className="text-amber-600 hover:text-amber-900 shrink-0"
                      aria-label="Dismiss error"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => startPracticeMode(activeTutorTopic)}
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111C45] hover:bg-[#1D2D66] text-white text-xs font-semibold transition-colors"
                >
                  <ListChecks className="w-3.5 h-3.5" />
                  Generate Practice Questions
                </button>
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleSend(q)}
                    disabled={isTyping}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-[#F2F0FF] hover:bg-[#E4E0FF] text-[#5368E7] border border-[#DFDAFF] text-xs font-medium transition-colors disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSend()
                }}
                className="flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Ask about ${activeTutorTopic} (e.g., "Why does indexing start at 0?")...`}
                  className="flex-1 px-4 py-3 rounded-xl bg-[#F6F7FB] border border-slate-200 text-sm text-[#111C45] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30 focus:border-[#5368E7]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  className="px-4 sm:px-5 py-3 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] disabled:bg-slate-300 text-white text-sm font-semibold shadow-sm transition-colors inline-flex items-center gap-2 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          </>
        ) : (
          /* Interactive Adaptive Practice Mode */
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-[#FAFBFD]">
            <div className="max-w-2xl mx-auto space-y-6">
              {!practiceFinished ? (
                <>
                  {/* Progress Bar */}
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <Badge variant="lavender">
                        Adaptive Practice • {activeTutorTopic}
                      </Badge>
                      <p className="text-xs text-slate-500 mt-1.5">
                        Question {practiceIndex + 1} of {practiceQuestions.length} • Targets:{' '}
                        <strong className="text-[#111C45]">{currentQuestion.concept}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMode('chat')}
                      className="text-xs font-semibold text-slate-500 hover:text-[#111C45]"
                    >
                      Back to chat
                    </button>
                  </div>

                  <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#5368E7] rounded-full transition-all duration-300"
                      style={{
                        width: `${((practiceIndex + (answeredCurrent ? 1 : 0)) / practiceQuestions.length) * 100}%`,
                      }}
                    />
                  </div>

                  {/* Question Card */}
                  <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-4">
                    <div className="text-base font-bold text-[#111C45]">
                      {renderRichText(currentQuestion.question)}
                    </div>

                    {currentQuestion.code && (
                      <CodeBlock code={currentQuestion.code} language="python" compact />
                    )}

                    <div className="grid grid-cols-1 gap-2.5 pt-2">
                      {currentQuestion.options.map((opt, idx) => {
                        const isPicked = selectedOption === idx
                        const isRight = idx === currentQuestion.correctIndex

                        let styleClass =
                          'border-slate-200 bg-white hover:border-[#5368E7]/50 hover:bg-[#F2F0FF]/40 text-[#111C45]'
                        if (answeredCurrent) {
                          if (isRight) {
                            styleClass =
                              'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold'
                          } else if (isPicked && !isRight) {
                            styleClass = 'border-red-300 bg-red-50 text-red-900'
                          } else {
                            styleClass = 'border-slate-100 bg-slate-50 text-slate-400'
                          }
                        } else if (isPicked) {
                          styleClass =
                            'border-[#5368E7] bg-[#F2F0FF] text-[#111C45] ring-2 ring-[#5368E7]/20 font-semibold'
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={answeredCurrent}
                            onClick={() => setSelectedOption(idx)}
                            className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-all flex items-center justify-between gap-3 ${styleClass}`}
                          >
                            <span className="flex items-center gap-3">
                              <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="font-mono text-[13px]">{opt}</span>
                            </span>
                            {answeredCurrent && isRight && (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                            )}
                            {answeredCurrent && isPicked && !isRight && (
                              <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                            )}
                          </button>
                        )
                      })}
                    </div>

                    {/* Explanation feedback */}
                    {answeredCurrent && (
                      <div
                        className={`rounded-xl p-4 border text-xs space-y-1.5 animate-fade-in ${
                          selectedOption === currentQuestion.correctIndex
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <p className="font-bold text-sm">
                          {selectedOption === currentQuestion.correctIndex
                            ? 'Correct! Memory reinforced.'
                            : 'Not quite — mistake flagged for long-term memory.'}
                        </p>
                        <div className="text-slate-700">
                          {renderRichText(currentQuestion.explanation)}
                        </div>
                        <p className="font-semibold text-[#5368E7] pt-1">
                          Memory tip: {currentQuestion.memoryTip}
                        </p>
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      {!answeredCurrent ? (
                        <button
                          type="button"
                          disabled={selectedOption === null}
                          onClick={handleSubmitPracticeAnswer}
                          className="px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
                        >
                          Check Answer
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleNextPracticeQuestion}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111C45] hover:bg-[#1E2E68] text-white text-sm font-semibold transition-colors"
                        >
                          <span>
                            {practiceIndex + 1 < practiceQuestions.length
                              ? 'Next Question'
                              : 'Finish & Update Memory'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                /* Practice Results Summary */
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-5">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center">
                    <Brain className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-[#111C45]">
                      Practice Complete — Memory Synced!
                    </h3>
                    <p className="text-sm text-slate-500 mt-1">
                      Your score on <strong>{activeTutorTopic}</strong> has been stored and reflected across all analytics charts.
                    </p>
                  </div>

                  {lastDiff && (
                    <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
                      <div className="rounded-xl bg-[#F6F7FB] p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Quiz Score</p>
                        <p className="text-xl font-bold text-[#111C45]">{lastDiff.sessionScore}%</p>
                      </div>
                      <div className="rounded-xl bg-[#F6F7FB] p-3">
                        <p className="text-[10px] font-bold uppercase text-slate-400">Before</p>
                        <p className="text-xl font-bold text-slate-600">{lastDiff.accuracyBefore}%</p>
                      </div>
                      <div className="rounded-xl bg-[#F2F0FF] border border-[#DDD7FF] p-3">
                        <p className="text-[10px] font-bold uppercase text-[#5368E7]">New Mastery</p>
                        <p className="text-xl font-bold text-[#5368E7]">{lastDiff.accuracyAfter}%</p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => startPracticeMode(activeTutorTopic)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F2F0FF] hover:bg-[#E3DEFF] text-[#5368E7] text-sm font-semibold"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Practise Again
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('chat')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold"
                    >
                      Return to AI Chat
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Mobile History Drawer */}
      {showHistoryMobile && (
        <div className="xl:hidden fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#111C45]/45 backdrop-blur-[2px]"
            onClick={() => setShowHistoryMobile(false)}
          />
          <div className="relative w-[300px] max-w-[85vw] h-full bg-white shadow-2xl z-10 flex flex-col">
            <div className="p-2 flex justify-end border-b border-slate-100">
              <button
                type="button"
                onClick={() => setShowHistoryMobile(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{historyList}</div>
          </div>
        </div>
      )}
    </div>
  )
}
