import React, { useEffect, useMemo, useState } from 'react'
import {
  ClipboardCheck,
  Play,
  History,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Sparkles,
  Brain,
  ArrowRight,
  AlertTriangle,
  Loader2,
  FileText,
  Clock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { evaluateAssessment } from '../services/questionGeneratorService'
import { getMasteryTier } from '../data/seedData'
import { formatDateTime } from '../utils/dateTime'
import { Badge } from '../components/common/Badge'
import { ProgressRing } from '../components/common/ProgressRing'

const TYPE_LABELS = {
  mcq: 'MCQ',
  true_false: 'True / False',
  short_answer: 'Short Answer',
  descriptive: 'Descriptive',
}

export function AssessmentsPage() {
  const {
    state,
    activeQuizId,
    setActiveQuizId,
    deleteReadyQuiz,
    recordAssessmentCompletion,
    navigate,
    openTutorForTopic,
  } = useApp()

  const [tab, setTab] = useState(activeQuizId ? 'take' : 'ready') // 'ready' | 'take' | 'result' | 'history'
  const [currentIdx, setCurrentIdx] = useState(0)
  const [answers, setAnswers] = useState({})
  const [flagged, setFlagged] = useState({})
  const [isEvaluating, setIsEvaluating] = useState(false)
  const [confirmPartialSubmit, setConfirmPartialSubmit] = useState(false)
  const [latestResult, setLatestResult] = useState(null)
  const [quizStartTime, setQuizStartTime] = useState(Date.now())
  const [expandedHistoryId, setExpandedHistoryId] = useState(state.assessments[0]?.id || null)

  const activeQuiz = useMemo(() => {
    if (activeQuizId) {
      return state.readyQuizzes.find((q) => q.id === activeQuizId) || null
    }
    return state.readyQuizzes[0] || null
  }, [state.readyQuizzes, activeQuizId])

  useEffect(() => {
    if (activeQuizId && activeQuiz) {
      setTab('take')
      setCurrentIdx(0)
      setAnswers({})
      setFlagged({})
      setLatestResult(null)
      setQuizStartTime(Date.now())
    }
  }, [activeQuizId])

  useEffect(() => {
    if (tab === 'take' && !activeQuiz) {
      setTab('ready')
    }
  }, [tab, activeQuiz])

  const startQuiz = (quizId) => {
    setActiveQuizId(quizId)
    setCurrentIdx(0)
    setAnswers({})
    setFlagged({})
    setConfirmPartialSubmit(false)
    setLatestResult(null)
    setQuizStartTime(Date.now())
    setTab('take')
  }

  const handleSubmit = async (force = false) => {
    if (!activeQuiz || isEvaluating) return
    const unanswered = activeQuiz.questions.length - answeredCount
    if (!force && unanswered > 0) {
      setConfirmPartialSubmit(true)
      return
    }
    setConfirmPartialSubmit(false)
    setIsEvaluating(true)
    try {
      const evaluated = await evaluateAssessment(activeQuiz, answers)
      const elapsedMin = Math.max(2, Math.round((Date.now() - quizStartTime) / 60000) || 8)
      recordAssessmentCompletion(evaluated, elapsedMin)
      setLatestResult(evaluated)
      setExpandedHistoryId(evaluated.id)
      setTab('result')
    } finally {
      setIsEvaluating(false)
    }
  }

  const answeredCount = activeQuiz
    ? activeQuiz.questions.filter((q) => {
        const val = answers[q.id]
        return typeof val === 'number' || (typeof val === 'string' && val.trim().length > 0)
      }).length
    : 0

  const currentQuestion = activeQuiz?.questions[currentIdx] || null

  return (
    <div className="space-y-6">
      {/* Top Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 shadow-sm overflow-x-auto">
          {[
            { id: 'ready', label: `Ready Quizzes (${state.readyQuizzes.length})`, icon: ClipboardCheck },
            ...(activeQuiz && tab === 'take'
              ? [{ id: 'take', label: 'Active Assessment', icon: Play }]
              : []),
            ...(latestResult
              ? [{ id: 'result', label: 'Evaluation Report', icon: Sparkles }]
              : []),
            { id: 'history', label: `Assessment History (${state.assessments.length})`, icon: History },
          ].map((item) => {
            const Icon = item.icon
            const active = tab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  active ? 'bg-[#5368E7] text-white shadow-sm' : 'text-slate-600 hover:text-[#111C45]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => navigate('materials')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111C45] hover:bg-[#1D2D66] text-white text-xs font-semibold transition-colors"
        >
          <FileText className="w-3.5 h-3.5" />
          Generate From Study Materials
        </button>
      </div>

      {/* READY QUIZZES TAB */}
      {tab === 'ready' && (
        <div className="space-y-4">
          {state.readyQuizzes.length === 0 ? (
            <div className="card-surface p-10 text-center space-y-3">
              <ClipboardCheck className="w-10 h-10 text-[#5368E7] mx-auto" />
              <h3 className="text-base font-bold text-[#111C45]">No assessments queued yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Upload a PDF, DOCX, or PPTX note inside Study Materials and generate grounded MCQ,
                True/False, Short Answer, or Descriptive questions.
              </p>
              <button
                type="button"
                onClick={() => navigate('materials')}
                className="px-4 py-2.5 rounded-xl bg-[#5368E7] text-white text-xs font-semibold"
              >
                Open Study Materials
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.readyQuizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className="card-surface card-surface-hover p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="lavender">{quiz.topic}</Badge>
                        <Badge variant={quiz.difficulty === 'Hard' ? 'weak' : quiz.difficulty === 'Easy' ? 'strong' : 'good'}>
                          {quiz.difficulty}
                        </Badge>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteReadyQuiz(quiz.id)}
                        className="text-slate-400 hover:text-red-500 p-1"
                        aria-label="Delete quiz"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <h3 className="text-base font-bold text-[#111C45]">{quiz.title}</h3>
                    <p className="text-xs text-slate-500">
                      Source: <strong className="text-slate-700">{quiz.materialName}</strong>
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-1">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                        {quiz.questionCount} questions
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-semibold">
                        {quiz.totalMarks} marks
                      </span>
                      {quiz.types.map((t) => (
                        <span key={t} className="px-2 py-0.5 rounded-md bg-[#F2F0FF] text-[#5368E7] font-medium">
                          {TYPE_LABELS[t] || t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400">{quiz.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => startQuiz(quiz.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs font-semibold shadow-sm transition-colors"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      Start Assessment
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE ASSESSMENT TAB */}
      {tab === 'take' && activeQuiz && currentQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Question Workspace */}
          <section className="lg:col-span-8 card-surface p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="lavender">
                    Question {currentIdx + 1} of {activeQuiz.questions.length}
                  </Badge>
                  <Badge variant="navy">{TYPE_LABELS[currentQuestion.type] || currentQuestion.type}</Badge>
                  <span className="text-xs font-bold text-[#5368E7]">
                    {currentQuestion.marks} {currentQuestion.marks === 1 ? 'mark' : 'marks'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  {activeQuiz.topic} • {currentQuestion.chapterTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFlagged((prev) => ({ ...prev, [currentQuestion.id]: !prev[currentQuestion.id] }))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  flagged[currentQuestion.id]
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-white text-slate-500 border-slate-200 hover:border-amber-300'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                {flagged[currentQuestion.id] ? 'Flagged' : 'Flag'}
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-base sm:text-[17px] font-bold text-[#111C45] leading-relaxed">
                {currentQuestion.question}
              </p>
              <p className="text-[11px] text-slate-400">
                Concept tested: <strong className="text-slate-600">{currentQuestion.concept}</strong>
              </p>
            </div>

            {/* Answer Input by Question Type */}
            {(currentQuestion.type === 'mcq' || currentQuestion.type === 'true_false') ? (
              <div className="grid grid-cols-1 gap-2.5">
                {currentQuestion.options.map((opt, oIdx) => {
                  const picked = answers[currentQuestion.id] === oIdx
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: oIdx }))
                      }
                      className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all flex items-center gap-3 ${
                        picked
                          ? 'bg-[#F2F0FF] border-[#5368E7] text-[#111C45] ring-2 ring-[#5368E7]/20 font-semibold'
                          : 'bg-white border-slate-200 hover:border-[#5368E7]/50 hover:bg-[#FAFBFD] text-slate-700'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                          picked ? 'bg-[#5368E7] text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">
                    {currentQuestion.type === 'descriptive'
                      ? 'Write a clear, detailed explanation:'
                      : 'Write a concise 1–2 sentence answer:'}
                  </span>
                  <Badge variant="simulated">
                    <Sparkles className="w-3 h-3" /> AI-assisted rubric grading
                  </Badge>
                </div>
                <textarea
                  rows={currentQuestion.type === 'descriptive' ? 6 : 3}
                  value={answers[currentQuestion.id] || ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                  }
                  placeholder="Type your answer here using key concepts from your uploaded study material..."
                  className="w-full p-4 rounded-xl bg-[#FAFBFD] border border-slate-200 text-sm text-[#111C45] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#5368E7]/30 focus:border-[#5368E7]"
                />
                <p className="text-[11px] text-slate-400">
                  Words:{' '}
                  {(answers[currentQuestion.id] || '').trim().split(/\s+/).filter(Boolean).length}
                </p>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-semibold text-[#111C45]"
              >
                <ChevronLeft className="w-4 h-4" />
                Previous
              </button>

              {currentIdx < activeQuiz.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(activeQuiz.questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111C45] hover:bg-[#1E2E68] text-white text-xs font-semibold"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  disabled={isEvaluating}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs sm:text-sm font-semibold shadow-sm"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Evaluating & Updating Memory...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Submit Assessment
                    </>
                  )}
                </button>
              )}
            </div>
          </section>

          {/* Question Navigator Sidebar */}
          <aside className="lg:col-span-4 card-surface p-5 space-y-4 sticky top-[120px]">
            <div>
              <h3 className="text-sm font-bold text-[#111C45]">Question Navigator</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {answeredCount} of {activeQuiz.questions.length} answered • {activeQuiz.totalMarks} marks
              </p>
            </div>

            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#5368E7] rounded-full transition-all duration-300"
                style={{
                  width: `${(answeredCount / Math.max(1, activeQuiz.questions.length)) * 100}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-5 gap-2">
              {activeQuiz.questions.map((q, idx) => {
                const val = answers[q.id]
                const isAnswered =
                  typeof val === 'number' || (typeof val === 'string' && val.trim().length > 0)
                const isCurrent = idx === currentIdx
                const isFlagged = Boolean(flagged[q.id])

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`relative h-10 rounded-xl text-xs font-bold border transition-all ${
                      isCurrent
                        ? 'bg-[#111C45] text-white border-[#111C45] ring-2 ring-[#5368E7]/30'
                        : isAnswered
                        ? 'bg-[#F2F0FF] text-[#5368E7] border-[#C9C1FF]'
                        : 'bg-white text-slate-500 border-slate-200 hover:border-[#5368E7]/40'
                    }`}
                  >
                    {idx + 1}
                    {isFlagged && (
                      <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white" />
                    )}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#111C45]" />Current</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-[#F2F0FF] border border-[#C9C1FF]" />Answered</span>
              <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" />Flagged</span>
            </div>

            {confirmPartialSubmit && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-2.5 animate-fade-in">
                <p className="font-semibold">
                  You have {activeQuiz.questions.length - answeredCount} unanswered question(s).
                </p>
                <p className="text-amber-800">
                  Unanswered items receive 0 marks and are flagged for review. Submit anyway?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleSubmit(true)}
                    className="flex-1 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Submit Anyway
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPartialSubmit(false)}
                    className="flex-1 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold"
                  >
                    Continue Answering
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={isEvaluating}
              className="w-full py-2.5 px-4 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs font-semibold shadow-sm transition-colors inline-flex items-center justify-center gap-2"
            >
              {isEvaluating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Grading...
                </>
              ) : (
                <>Submit & Evaluate ({answeredCount}/{activeQuiz.questions.length})</>
              )}
            </button>
          </aside>
        </div>
      )}

      {/* EVALUATION REPORT TAB */}
      {tab === 'result' && latestResult && (
        <div className="space-y-6 animate-fade-in">
          <section className="rounded-3xl bg-gradient-to-br from-[#111C45] via-[#1B2D6E] to-[#5368E7] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold">
                  <Brain className="w-3.5 h-3.5 text-emerald-300" />
                  Long-Term Memory & Weak Topics Updated
                </span>
                {latestResult.hasSubjective && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-violet-400/25 text-violet-100 text-[11px] font-semibold">
                    Simulated AI Rubric Applied
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold">{latestResult.title}</h2>
              <p className="text-sm text-indigo-100">
                Score: <strong className="text-white">{latestResult.earnedMarks} / {latestResult.totalMarks} marks</strong> •{' '}
                {latestResult.correctCount} strong • {latestResult.wrongCount} need revision
              </p>
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('weak-topics')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#111C45] text-xs font-bold hover:bg-[#F2F0FF]"
                >
                  View Weak Topic Analysis <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('recommendations')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25"
                >
                  Updated Recommendations
                </button>
                <button
                  type="button"
                  onClick={() => openTutorForTopic(latestResult.topic)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 text-indigo-100 text-xs font-semibold hover:bg-white/20"
                >
                  Discuss Mistakes with AI Tutor
                </button>
              </div>
            </div>

            <div className="bg-white rounded-full p-2 shadow-xl self-start md:self-center">
              <ProgressRing
                value={latestResult.percentage}
                size={122}
                strokeWidth={11}
                color={getMasteryTier(latestResult.percentage).color}
                sublabel="Score"
              />
            </div>
          </section>

          {/* Per-Question Detailed Evaluation */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-[#111C45]">Question-by-Question Evaluation</h3>
            {latestResult.results.map((r, idx) => (
              <div
                key={r.questionId}
                className={`card-surface p-5 border-l-4 ${
                  r.isCorrect ? 'border-l-emerald-500' : 'border-l-red-500'
                } space-y-3`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {r.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                    )}
                    <span className="text-sm font-bold text-[#111C45]">
                      Q{idx + 1} • {r.concept}
                    </span>
                    <Badge variant="lavender">{TYPE_LABELS[r.type] || r.type}</Badge>
                    {r.evaluationMethod === 'simulated_ai_rubric' && (
                      <Badge variant="simulated">AI Rubric</Badge>
                    )}
                  </div>
                  <span className="text-xs font-bold text-[#111C45]">
                    {r.awardedMarks} / {r.maxMarks} marks
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-[#F6F7FB] p-3">
                    <p className="font-bold text-slate-500 uppercase text-[10px]">Your Answer</p>
                    <p className="text-[#111C45] mt-1 leading-relaxed">{r.studentAnswer}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 p-3">
                    <p className="font-bold text-emerald-700 uppercase text-[10px]">
                      {r.evaluationMethod === 'simulated_ai_rubric' ? 'Model Reference Answer' : 'Correct Answer'}
                    </p>
                    <p className="text-emerald-950 mt-1 leading-relaxed">{r.correctAnswer}</p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed bg-[#F2F0FF]/50 border border-[#E3DEFF] rounded-xl p-3">
                  <strong>Explanation:</strong> {r.feedback}
                </p>

                {r.missingKeywords?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    <span className="font-semibold text-slate-600">Concepts to strengthen:</span>
                    {r.missingKeywords.map((kw) => (
                      <span key={kw} className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </section>
        </div>
      )}

      {/* ASSESSMENT HISTORY TAB */}
      {tab === 'history' && (
        <div className="space-y-3">
          {state.assessments.length === 0 ? (
            <div className="card-surface p-10 text-center text-sm text-slate-500">
              No completed assessments yet. Start a quiz to populate your history!
            </div>
          ) : (
            state.assessments.map((item) => {
              const tier = getMasteryTier(item.percentage)
              const expanded = expandedHistoryId === item.id
              const badgeVar =
                tier.key === 'strong'
                  ? 'strong'
                  : tier.key === 'good'
                  ? 'good'
                  : tier.key === 'needs_improvement'
                  ? 'warn'
                  : 'weak'

              return (
                <div key={item.id} className="card-surface overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedHistoryId(expanded ? null : item.id)}
                    className="w-full p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-slate-50/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm sm:text-base font-bold text-[#111C45] truncate">
                          {item.title}
                        </h4>
                        <Badge variant={badgeVar} dot>
                          {item.percentage}%
                        </Badge>
                        {item.hasSubjective && <Badge variant="simulated">AI Rubric</Badge>}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-slate-500">
                        <span>{item.topic}</span>
                        <span>• {item.earnedMarks}/{item.totalMarks} marks</span>
                        <span>• {item.correctCount}/{item.totalQuestions} correct</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDateTime(item.isoTimestamp || item.completedAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-[#5368E7]">
                      <span>{expanded ? 'Hide details' : 'Review'}</span>
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </button>

                  {expanded && (
                    <div className="px-5 pb-5 pt-1 border-t border-slate-100 space-y-2.5 bg-[#FAFBFD]">
                      {item.results.map((r, i) => (
                        <div
                          key={r.questionId || i}
                          className="rounded-xl bg-white border border-slate-200/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            {r.isCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                            ) : (
                              <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#111C45]">{r.concept}</p>
                              <p className="text-slate-500 mt-0.5">{r.feedback}</p>
                            </div>
                          </div>
                          <span className="font-bold text-slate-700 shrink-0">
                            {r.awardedMarks}/{r.maxMarks}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => openTutorForTopic(item.topic)}
                          className="text-xs font-semibold text-[#5368E7] hover:underline"
                        >
                          Review weak concepts in AI Tutor →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
