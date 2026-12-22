import React, { useMemo, useRef, useState } from 'react'
import {
  Upload,
  FileText,
  FileSpreadsheet,
  FileCheck2,
  Trash2,
  Sparkles,
  BookOpen,
  Lightbulb,
  Eye,
  ListChecks,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  Play,
  Layers,
  Brain,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import {
  parseAndAnalyzeMaterial,
  buildSampleMaterial,
  validateMaterialFile,
  ALLOWED_EXTENSIONS,
} from '../services/documentParserService'
import { generateGroundedQuestions } from '../services/questionGeneratorService'
import { Badge } from '../components/common/Badge'

const TYPE_META = {
  mcq: { label: 'MCQ', desc: 'Multiple choice (auto-graded)' },
  true_false: { label: 'True / False', desc: 'Binary statement (auto-graded)' },
  short_answer: { label: 'Short Answer', desc: '1–2 sentences (AI rubric)' },
  descriptive: { label: 'Descriptive', desc: 'Detailed explanation (AI rubric)' },
}

export function StudyMaterialsPage() {
  const { state, addStudyMaterial, deleteStudyMaterial, saveGeneratedQuiz, openTutorForTopic } = useApp()

  const fileInputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState({ step: '', percent: 0 })
  const [uploadError, setUploadError] = useState(null)

  const [selectedMaterialId, setSelectedMaterialId] = useState(state.materials[0]?.id || null)
  const [detailTab, setDetailTab] = useState('chapters') // 'chapters' | 'concepts' | 'preview' | 'generate'

  // Question generator state
  const [selectedChapterId, setSelectedChapterId] = useState('')
  const [selectedTopic, setSelectedTopic] = useState('')
  const [difficulty, setDifficulty] = useState('Medium')
  const [questionCount, setQuestionCount] = useState(5)
  const [selectedTypes, setSelectedTypes] = useState(['mcq', 'true_false', 'short_answer', 'descriptive'])
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationError, setGenerationError] = useState(null)
  const [previewQuiz, setPreviewQuiz] = useState(null)

  const activeMaterial = useMemo(() => {
    if (selectedMaterialId) {
      const found = state.materials.find((m) => m.id === selectedMaterialId)
      if (found) return found
    }
    return state.materials[0] || null
  }, [state.materials, selectedMaterialId])

  const effectiveChapterId = useMemo(() => {
    if (!activeMaterial) return ''
    if (selectedChapterId && activeMaterial.chapters.some((c) => c.id === selectedChapterId)) {
      return selectedChapterId
    }
    return activeMaterial.chapters[0]?.id || ''
  }, [activeMaterial, selectedChapterId])

  const effectiveChapter = activeMaterial?.chapters.find((c) => c.id === effectiveChapterId) || null

  const effectiveTopic = useMemo(() => {
    if (selectedTopic && activeMaterial?.topics?.includes(selectedTopic)) return selectedTopic
    return effectiveChapter?.topics?.[0] || activeMaterial?.topics?.[0] || ''
  }, [activeMaterial, effectiveChapter, selectedTopic])

  const processFile = async (file) => {
    setUploadError(null)
    setGenerationError(null)
    const validation = validateMaterialFile(file)
    if (!validation.valid) {
      setUploadError(validation.error)
      return
    }

    const duplicate = state.materials.find(
      (m) => m.fileName.toLowerCase() === file.name.toLowerCase() && m.fileSize === file.size
    )
    if (duplicate) {
      setSelectedMaterialId(duplicate.id)
      setSelectedChapterId(duplicate.chapters[0]?.id || '')
      setSelectedTopic(duplicate.topics?.[0] || '')
      setUploadError(`"${file.name}" is already in your library. Opened the existing analyzed document to avoid duplicates.`)
      return
    }

    setUploading(true)
    setUploadProgress({ step: 'Starting analysis...', percent: 10 })
    try {
      const material = await parseAndAnalyzeMaterial(file, (prog) => setUploadProgress(prog))
      addStudyMaterial(material)
      setSelectedMaterialId(material.id)
      setSelectedChapterId(material.chapters[0]?.id || '')
      setSelectedTopic(material.topics?.[0] || '')
      setDetailTab('chapters')
      setPreviewQuiz(null)
    } catch (err) {
      setUploadError(err?.message || 'Unable to process this file.')
    } finally {
      setUploading(false)
    }
  }

  const handleLoadSample = () => {
    setUploadError(null)
    const sample = {
      ...buildSampleMaterial(),
      id: `mat-sample-${Date.now()}`,
      fileName: `Python_Arrays_Notes_v${state.materials.length + 1}.pdf`,
      isSample: true,
    }
    addStudyMaterial(sample)
    setSelectedMaterialId(sample.id)
    setSelectedChapterId(sample.chapters[0]?.id || '')
    setSelectedTopic(sample.topics?.[0] || '')
    setDetailTab('chapters')
    setPreviewQuiz(null)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) processFile(file)
  }

  const toggleType = (typeKey) => {
    setSelectedTypes((prev) => {
      if (prev.includes(typeKey)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== typeKey)
      }
      return [...prev, typeKey]
    })
  }

  const handleGenerateQuestions = async () => {
    if (!activeMaterial || isGenerating) return
    setIsGenerating(true)
    setGenerationError(null)
    setPreviewQuiz(null)
    try {
      const quiz = await generateGroundedQuestions({
        material: activeMaterial,
        chapterId: effectiveChapterId,
        topic: effectiveTopic,
        difficulty,
        count: Number(questionCount),
        types: selectedTypes,
      })
      setPreviewQuiz(quiz)
    } catch (err) {
      setGenerationError(err?.message || 'Unable to generate questions from this chapter.')
    } finally {
      setIsGenerating(false)
    }
  }

  const fileIcon = (type) => {
    if (type === 'PPTX') return <FileSpreadsheet className="w-5 h-5 text-amber-600" />
    if (type === 'DOCX') return <FileCheck2 className="w-5 h-5 text-[#5368E7]" />
    return <FileText className="w-5 h-5 text-red-500" />
  }

  return (
    <div className="space-y-6">
      {/* Drag-and-Drop Upload Card */}
      <section className="card-surface p-5 sm:p-6">
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-all ${
            isDragging
              ? 'border-[#5368E7] bg-[#F2F0FF] scale-[1.005]'
              : 'border-slate-300 bg-[#FAFBFD] hover:border-[#5368E7]/60 hover:bg-[#F2F0FF]/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) processFile(f)
              e.target.value = ''
            }}
          />

          {uploading ? (
            <div className="max-w-md mx-auto space-y-3 py-2">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F2F0FF] text-[#5368E7] flex items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-bold text-[#111C45]">{uploadProgress.step}</p>
              <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#5368E7] rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>
              <p className="text-xs text-slate-500">Extracting text & indexing chapters into memory...</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#111C45] to-[#5368E7] text-white flex items-center justify-center shadow-lg shadow-[#5368E7]/20">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#111C45]">
                  Upload Your Study Materials
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-xl mx-auto">
                  Drag & drop a <strong>PDF, DOCX, or PPTX</strong> file (max 20 MB). LearnLoop AI
                  extracts the text, detects chapters & key concepts, summarizes each chapter, and
                  generates grounded assessments automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-sm font-semibold shadow-sm transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Choose PDF / DOCX / PPTX
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#5368E7] text-[#111C45] text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#5368E7]" />
                  Add Sample Notes (Demo)
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-500">
                {ALLOWED_EXTENSIONS.map((ext) => (
                  <span key={ext} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-mono uppercase font-semibold">
                    .{ext}
                  </span>
                ))}
                <span>• Parsed locally in-browser • Persisted in localStorage</span>
              </div>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-800 animate-fade-in">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
        )}
      </section>

      {/* Library + Document Inspector & Question Generator */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Uploaded Library */}
        <aside className="xl:col-span-4 card-surface p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#111C45]">Uploaded Library</h3>
              <p className="text-[11px] text-slate-500">{state.materials.length} material(s) saved</p>
            </div>
            <Badge variant="lavender">
              <Brain className="w-3 h-3" /> Synced
            </Badge>
          </div>

          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {state.materials.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                No study materials uploaded yet. Upload a PDF, DOCX, or PPTX above to get started.
              </div>
            ) : (
              state.materials.map((mat) => {
                const isSelected = activeMaterial?.id === mat.id
                return (
                  <div
                    key={mat.id}
                    onClick={() => {
                      setSelectedMaterialId(mat.id)
                      setSelectedChapterId(mat.chapters[0]?.id || '')
                      setSelectedTopic(mat.topics?.[0] || '')
                      setPreviewQuiz(null)
                    }}
                    className={`group rounded-2xl border p-3.5 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#F2F0FF] border-[#5368E7] shadow-sm'
                        : 'bg-[#FAFBFD] border-slate-200/70 hover:bg-white hover:border-[#5368E7]/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {fileIcon(mat.fileType)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-bold text-[#111C45] truncate">{mat.fileName}</p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              deleteStudyMaterial(mat.id)
                              if (selectedMaterialId === mat.id) setSelectedMaterialId(null)
                            }}
                            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity shrink-0"
                            aria-label="Delete study material"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {mat.fileType} • {mat.fileSizeLabel} • {mat.unitCount} {mat.unitLabel}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#111C45]">
                            {mat.chapters.length} chapters
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[#5368E7]">
                            {mat.concepts.length} concepts
                          </span>
                          {mat.isSample && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                              Sample
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </aside>

        {/* Right: Document Preview + Chapter Summaries + AI Question Generator */}
        <div className="xl:col-span-8 card-surface overflow-hidden">
          {!activeMaterial ? (
            <div className="p-12 text-center text-sm text-slate-500">
              Select or upload a study material to inspect its extracted content and generate questions.
            </div>
          ) : (
            <>
              {/* Material Header */}
              <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-white to-[#F2F0FF]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center shrink-0">
                    {fileIcon(activeMaterial.fileType)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-[#111C45] truncate">
                      {activeMaterial.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      {activeMaterial.fileName} • {activeMaterial.wordCount} words • Uploaded {activeMaterial.uploadedAt}
                      {activeMaterial.noiseFiltered?.removedNoiseLines > 0 && (
                        <span className="ml-2 text-emerald-700 font-semibold">
                          • Filtered {activeMaterial.noiseFiltered.removedNoiseLines} noise/link line(s)
                        </span>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTab('generate')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs font-semibold shadow-sm transition-colors shrink-0"
                >
                  <ListChecks className="w-4 h-4" />
                  Generate Questions
                </button>
              </div>

              {/* Detail Tabs */}
              <div className="px-5 py-2.5 border-b border-slate-100 bg-[#FAFBFD] flex items-center gap-1.5 overflow-x-auto">
                {[
                  { id: 'chapters', label: `Chapters & Summaries (${activeMaterial.chapters.length})`, icon: BookOpen },
                  { id: 'concepts', label: `Topics & Concepts (${activeMaterial.concepts.length})`, icon: Lightbulb },
                  { id: 'preview', label: 'Document Preview', icon: Eye },
                  { id: 'generate', label: 'AI Question Generator', icon: Sparkles },
                ].map((tab) => {
                  const Icon = tab.icon
                  const isActive = detailTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDetailTab(tab.id)}
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-[#111C45] text-white shadow-sm'
                          : 'text-slate-600 hover:text-[#111C45] hover:bg-white'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Tab Body */}
              <div className="p-5 sm:p-6">
                {detailTab === 'chapters' && (
                  <div className="space-y-4">
                    {activeMaterial.chapters.map((ch) => (
                      <div
                        key={ch.id}
                        className="rounded-2xl border border-slate-200/80 bg-[#FAFBFD] hover:bg-white hover:border-[#5368E7]/40 p-4 sm:p-5 transition-all space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-[#F2F0FF] text-[#5368E7] text-[10.5px] font-bold">
                                CH {ch.number}
                              </span>
                              <h4 className="text-sm font-bold text-[#111C45]">{ch.title}</h4>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">{ch.wordCount} words</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedChapterId(ch.id)
                              setSelectedTopic(ch.topics?.[0] || activeMaterial.topics?.[0] || '')
                              setDetailTab('generate')
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-[#5368E7] text-[#5368E7] text-[11px] font-semibold shrink-0 transition-colors"
                          >
                            Quiz this chapter <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="rounded-xl bg-white border border-slate-100 p-3.5 text-xs text-slate-700 leading-relaxed">
                          <span className="font-bold text-[#111C45]">Chapter Summary: </span>
                          {ch.summary}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ch.concepts.map((concept) => (
                            <span
                              key={concept}
                              className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#F2F0FF] text-[#5368E7] border border-[#E3DEFF]"
                            >
                              {concept}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {detailTab === 'concepts' && (
                  <div className="space-y-6">
                    <div>
                      <h4 className="text-sm font-bold text-[#111C45] mb-3 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-[#5368E7]" /> Detected Topics (Synced to Memory & Weak Topic Analysis)
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeMaterial.topics.map((topic) => (
                          <div
                            key={topic}
                            className="rounded-xl bg-[#F6F7FB] border border-slate-200/70 p-3.5 flex items-center justify-between gap-2"
                          >
                            <span className="text-sm font-bold text-[#111C45]">{topic}</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => openTutorForTopic(topic)}
                                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#5368E7] text-[11px] font-semibold text-[#5368E7]"
                              >
                                Ask Tutor
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedTopic(topic)
                                  setDetailTab('generate')
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#5368E7] text-white text-[11px] font-semibold hover:bg-[#4256D4]"
                              >
                                Quiz
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-[#111C45] mb-3 flex items-center gap-2">
                        <Lightbulb className="w-4 h-4 text-amber-500" /> Important Concepts Extracted
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {activeMaterial.concepts.map((c) => (
                          <Badge key={c} variant="lavender" dot>
                            {c}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === 'preview' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-slate-600">
                        Extracted text preview from <strong className="text-[#111C45]">{activeMaterial.fileName}</strong>
                      </p>
                      <Badge variant="neutral">{activeMaterial.wordCount} words</Badge>
                    </div>
                    <div className="rounded-2xl bg-[#FAFBFD] border border-slate-200 p-5 max-h-[420px] overflow-y-auto whitespace-pre-wrap text-[13px] leading-relaxed text-slate-700 font-sans">
                      {activeMaterial.fullText || activeMaterial.extractedPreview}
                    </div>
                  </div>
                )}

                {detailTab === 'generate' && (
                  <div className="space-y-6">
                    <div className="rounded-2xl bg-[#F2F0FF]/70 border border-[#E3DEFF] p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-[#111C45] flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-[#5368E7]" />
                            AI-Based Question Generator
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Questions are strictly grounded in your uploaded chapter content.
                          </p>
                        </div>
                        <Badge variant="simulated" dot>
                          Simulated AI (LLM-Ready)
                        </Badge>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Chapter
                          </label>
                          <select
                            value={effectiveChapterId}
                            onChange={(e) => setSelectedChapterId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111C45]"
                          >
                            {activeMaterial.chapters.map((c) => (
                              <option key={c.id} value={c.id}>
                                Ch {c.number}: {c.title.slice(0, 32)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Topic
                          </label>
                          <select
                            value={effectiveTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111C45]"
                          >
                            {[...new Set([...(effectiveChapter?.topics || []), ...(activeMaterial.topics || [])])].map(
                              (t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              )
                            )}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Difficulty
                          </label>
                          <select
                            value={difficulty}
                            onChange={(e) => setDifficulty(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111C45]"
                          >
                            <option value="Easy">Easy</option>
                            <option value="Medium">Medium</option>
                            <option value="Hard">Hard</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Question Count
                          </label>
                          <select
                            value={questionCount}
                            onChange={(e) => setQuestionCount(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111C45]"
                          >
                            <option value={3}>3 Questions</option>
                            <option value={4}>4 Questions</option>
                            <option value={5}>5 Questions</option>
                            <option value={8}>8 Questions</option>
                            <option value={10}>10 Questions</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-2">
                          Question Types (select one or more)
                        </label>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                          {Object.entries(TYPE_META).map(([key, meta]) => {
                            const active = selectedTypes.includes(key)
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => toggleType(key)}
                                className={`text-left rounded-xl border p-2.5 transition-all ${
                                  active
                                    ? 'bg-[#5368E7] text-white border-[#5368E7] shadow-sm'
                                    : 'bg-white text-[#111C45] border-slate-200 hover:border-[#5368E7]/50'
                                }`}
                              >
                                <p className="text-xs font-bold">{meta.label}</p>
                                <p className={`text-[10px] mt-0.5 ${active ? 'text-indigo-100' : 'text-slate-500'}`}>
                                  {meta.desc}
                                </p>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2.5">
                        <button
                          type="button"
                          onClick={handleGenerateQuestions}
                          disabled={isGenerating}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111C45] hover:bg-[#1D2D66] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
                        >
                          {isGenerating ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Generating Grounded Questions...
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              Generate {questionCount} Questions
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Generation Error */}
                    {generationError && (
                      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start gap-2.5 text-xs text-red-800 animate-fade-in">
                        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        <span>{generationError}</span>
                      </div>
                    )}

                    {/* Preview Generated Quiz */}
                    {previewQuiz && (
                      <div className="space-y-4 animate-fade-in">
                        {previewQuiz.warnings?.length > 0 && (
                          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>{previewQuiz.warnings.join(' ')}</span>
                          </div>
                        )}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 p-4">
                          <div className="flex items-start gap-2.5">
                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                              <p className="text-sm font-bold text-emerald-950">
                                {previewQuiz.questionCount} Questions Ready ({previewQuiz.totalMarks} total marks)
                              </p>
                              <p className="text-xs text-emerald-800 mt-0.5">
                                {previewQuiz.title} • Difficulty: {previewQuiz.difficulty}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => saveGeneratedQuiz(previewQuiz, false)}
                              className="px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/50"
                            >
                              Save to Queue
                            </button>
                            <button
                              type="button"
                              onClick={() => saveGeneratedQuiz(previewQuiz, true)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#5368E7] hover:bg-[#4256D4] text-white text-xs font-semibold shadow-sm"
                            >
                              <Play className="w-3.5 h-3.5 fill-white" />
                              Attempt Assessment Now
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {previewQuiz.questions.map((q, idx) => (
                            <div
                              key={q.id}
                              className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-lg bg-[#F2F0FF] text-[#5368E7] text-xs font-bold flex items-center justify-center">
                                    {idx + 1}
                                  </span>
                                  <Badge variant="lavender">
                                    {TYPE_META[q.type]?.label || q.type}
                                  </Badge>
                                  <span className="text-[11px] font-medium text-slate-500">
                                    {q.concept}
                                  </span>
                                </div>
                                <span className="text-[11px] font-bold text-[#111C45]">
                                  {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm font-semibold text-[#111C45] leading-relaxed">
                                {q.question}
                              </p>
                              {q.options && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                                  {q.options.map((opt, oIdx) => (
                                    <div
                                      key={oIdx}
                                      className="text-xs px-3 py-1.5 rounded-lg bg-[#F6F7FB] border border-slate-100 text-slate-700"
                                    >
                                      <strong className="mr-1.5">{String.fromCharCode(65 + oIdx)}.</strong>
                                      {opt}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {q.sourceExcerpt && (
                                <p className="text-[10.5px] text-slate-400 italic pt-1">
                                  Source: “{q.sourceExcerpt.slice(0, 140)}{q.sourceExcerpt.length > 140 ? '…' : ''}”
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}
