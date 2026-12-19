import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import {
  AlertTriangle,
  Camera,
  Check,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Upload,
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

  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const galleryInputRef = useRef<HTMLInputElement | null>(null)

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
      if (cameraInputRef.current) cameraInputRef.current.value = ''
      if (galleryInputRef.current) galleryInputRef.current.value = ''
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
    <div className="bg-white text-black rounded-xl p-2 space-y-4">
      {/* Subject selector */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-black mb-2">
          1. Pick a subject
        </label>
        <div className="flex flex-wrap gap-1.5">
          {SUBJECTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSubject(s)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold transition cursor-pointer ${
                subject === s
                  ? 'bg-black text-white'
                  : 'bg-slate-100 text-black border border-slate-300 hover:bg-slate-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* OCR Confirmation View */}
      {ocrDraft ? (
        <form onSubmit={handleConfirmOcr} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-black">
              2. Check what I read from your photo
            </span>
            <button
              type="button"
              onClick={resetOcrDraft}
              className="text-xs font-semibold text-black hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retake photo
            </button>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded question preview"
              className="w-full max-h-40 object-contain rounded-lg border border-slate-300 bg-slate-50"
            />
          )}

          {ocrDraft.confidence_note && (
            <div className="flex items-start gap-2 text-xs text-black bg-amber-100 border border-amber-300 rounded-lg p-2.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-800" />
              <span>{ocrDraft.confidence_note}</span>
            </div>
          )}

          {ocrDraft.latex && (
            <div className="rounded-lg bg-slate-100 border border-slate-300 p-2.5 text-center text-black">
              <p className="text-xs text-black font-semibold mb-1">
                Detected Equation Preview
              </p>
              <MathText content={`$$${ocrDraft.latex}$$`} className="text-black" />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-black mb-1">
              Question text (edit if any digit or sign is wrong)
            </label>
            <textarea
              rows={3}
              value={editedText}
              onChange={(e) => setEditedText(e.target.value)}
              className="w-full rounded-lg border border-slate-400 bg-white text-black placeholder:text-slate-600 p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          {subject === 'Mathematics' && (
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-black mb-1">
                  Equation for Python check (optional)
                </label>
                <input
                  type="text"
                  value={editedSympy}
                  onChange={(e) => setEditedSympy(e.target.value)}
                  placeholder="e.g. 2*x + 5 = 13"
                  className="w-full rounded-lg border border-slate-400 bg-white text-black placeholder:text-slate-600 px-2.5 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-black mb-1">
                  Variable
                </label>
                <input
                  type="text"
                  value={editedVariable}
                  onChange={(e) => setEditedVariable(e.target.value)}
                  className="w-full rounded-lg border border-slate-400 bg-white text-black px-2.5 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={solving || !editedText.trim()}
            className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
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
        /* Normal Input View (Camera + Gallery + Typed) */
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-black mb-2">
              2. Snap a photo or pick from gallery
            </label>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImagePick}
              className="hidden"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              onChange={handleImagePick}
              className="hidden"
            />

            {ocrLoading ? (
              <div className="w-full py-2.5 px-3 rounded-lg border-2 border-dashed border-slate-400 bg-slate-50 text-black text-sm font-semibold inline-flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                Reading photo...
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={solving}
                  onClick={() => cameraInputRef.current?.click()}
                  className="py-2.5 px-3 rounded-lg border-2 border-dashed border-slate-400 bg-slate-50 hover:bg-slate-100 text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Camera className="w-4 h-4" />
                  Take Photo
                </button>
                <button
                  type="button"
                  disabled={solving}
                  onClick={() => galleryInputRef.current?.click()}
                  className="py-2.5 px-3 rounded-lg border-2 border-dashed border-slate-400 bg-slate-50 hover:bg-slate-100 text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-4 h-4" />
                  From Gallery
                </button>
              </div>
            )}

            {ocrError && (
              <p className="mt-2 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-300 rounded-lg p-2">
                {ocrError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px] font-bold text-slate-700">
            <div className="h-px flex-1 bg-slate-300" />
            <span>OR TYPE IT</span>
            <div className="h-px flex-1 bg-slate-300" />
          </div>

          <form onSubmit={handleTypedSubmit} className="space-y-2.5">
            <textarea
              rows={3}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder={
                subject === 'Mathematics'
                  ? 'Example: Solve for x: 3x - 7 = 14'
                  : 'Type the topic and example question...'
              }
              className="w-full rounded-lg border border-slate-400 bg-white text-black placeholder:text-slate-600 p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />

            <button
              type="submit"
              disabled={solving || ocrLoading || !questionText.trim()}
              className="w-full py-2.5 rounded-lg bg-black hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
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