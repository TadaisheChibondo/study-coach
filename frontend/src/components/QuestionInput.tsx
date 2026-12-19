import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react'
import { uploadQuestionImage } from '../api'
import type { OCRResult } from '../types'
import { MathText } from './MathText'

const SUBJECTS = [
  'Mathematics',
  'Combined Science',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Geography',
  'History',
]

interface QuestionInputProps {
  pin: string
  solving: boolean
  onSolve: (payload: {
    subject: string
    question_text: string
    question_latex?: string | null
    sympy_expr?: string | null
    variable?: string
    input_mode: 'text' | 'image'
  }) => Promise<void>
}

export function QuestionInput({ pin, solving, onSolve }: QuestionInputProps) {
  const [subject, setSubject] = useState('Mathematics')
  const [questionText, setQuestionText] = useState('')
  const [ocrLoading, setOcrLoading] = useState(false)
  const [ocrError, setOcrError] = useState<string | null>(null)

  // Two-step OCR confirmation state
  const [ocrDraft, setOcrDraft] = useState<OCRResult | null>(null)
  const [editedText, setEditedText] = useState('')
  const [editedSympy, setEditedSympy] = useState('')
  const [editedVariable, setEditedVariable] = useState('x')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  async function handleImagePick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    setOcrError(null)
    setOcrLoading(true)

    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(URL.createObjectURL(file))

    try {
      const result = await uploadQuestionImage(pin, file)
      setOcrDraft(result)
      setEditedText(result.plain_text)
      setEditedSympy(result.sympy_expr ?? '')
      setEditedVariable(result.variable || 'x')

      // Auto-select matching subject if recognized
      const matched = SUBJECTS.find(
        (s) => s.toLowerCase() === result.subject_guess.toLowerCase()
      )
      if (matched) setSubject(matched)
    } catch (err) {
      setOcrError(
        err instanceof Error ? err.message : 'Could not read image. Try again.'
      )
      setPreviewUrl(null)
    } finally {
      setOcrLoading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  function resetOcrDraft() {
    setOcrDraft(null)
    setEditedText('')
    setEditedSympy('')
    setEditedVariable('x')
    setOcrError(null)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
      setPreviewUrl(null)
    }
  }

  async function handleConfirmOcr(e: FormEvent) {
    e.preventDefault()
    if (!editedText.trim()) return
    await onSolve({
      subject,
      question_text: editedText.trim(),
      question_latex: ocrDraft?.latex ?? null,
      sympy_expr: editedSympy.trim() || null,
      variable: editedVariable.trim() || 'x',
      input_mode: 'image',
    })
  }

  async function handleTypedSubmit(e: FormEvent) {
    e.preventDefault()
    if (!questionText.trim()) return
    await onSolve({
      subject,
      question_text: questionText.trim(),
      input_mode: 'text',
    })
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-5">
      {/* Subject selector */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          1. Pick a subject
        </label>
        <div className="flex flex-wrap gap-2">
          {SUBJECTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSubject(s)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                subject === s
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* OCR Confirmation View */}
      {ocrDraft ? (
        <form onSubmit={handleConfirmOcr} className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              2. Check what I read from your photo
            </span>
            <button
              type="button"
              onClick={resetOcrDraft}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retake photo
            </button>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded question preview"
              className="w-full max-h-48 object-contain rounded-xl border border-slate-200 bg-slate-50"
            />
          )}

          {ocrDraft.confidence_note && (
            <div className="flex items-start gap-2 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{ocrDraft.confidence_note}</span>
            </div>
          )}

          {ocrDraft.latex && (
            <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3 text-center">
              <p className="text-xs text-indigo-600 font-medium mb-1">
                Detected Equation Preview
              </p>
              <MathText content={`$$${ocrDraft.latex}$$`} />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Question text (edit if any digit or sign is wrong)
            </label>
            <textarea
              rows={3}
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {subject === 'Mathematics' && (
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Equation for Python check (optional)
                </label>
                <input
                  type="text"
                  value={editedSympy}
                  onChange={(e) => setEditedSympy(e.target.value)}
                  placeholder="e.g. 2*x + 5 = 13"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Variable
                </label>
                <input
                  type="text"
                  value={editedVariable}
                  onChange={(e) => setEditedVariable(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={solving || !editedText.trim()}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
          >
            {solving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Building step-by-step guide...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                Looks Right — Explain Step-by-Step
              </>
            )}
          </button>
        </form>
      ) : (
        /* Normal Input View (Camera + Typed) */
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              2. Snap a notebook photo or type your question
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={handleImagePick}
              className="hidden"
            />

            <button
              type="button"
              disabled={ocrLoading || solving}
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3.5 px-4 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-50 text-indigo-700 font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              {ocrLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Reading photo...
                </>
              ) : (
                <>
                  <Camera className="w-5 h-5" />
                  Take Photo or Upload Question Image
                </>
              )}
            </button>

            <p className="text-xs text-slate-400 text-center mt-1.5">
              Tip: Crop close to the question — keep names or personal info out of the photo.
            </p>

            {ocrError && (
              <p className="mt-2 text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                {ocrError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>OR TYPE IT</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleTypedSubmit} className="space-y-3">
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder={
                subject === 'Mathematics'
                  ? 'Example: Solve for x: 3x - 7 = 14 (or paste a topic & example question)'
                  : 'Type the topic and an example question you want explained...'
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <button
              type="submit"
              disabled={solving || ocrLoading || !questionText.trim()}
              className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {solving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Preparing your lesson...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Explain Step-by-Step
                  <Send className="w-3.5 h-3.5 ml-0.5" />
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  )
}