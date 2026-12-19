import type {
  CheckResponse,
  OCRResult,
  SolveResponse,
  UserProfile,
  DashboardResponse,
} from './types'

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.detail) message = String(data.detail)
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(message)
  }
  return res.json() as Promise<T>
}

export async function fetchMe(pin: string): Promise<UserProfile> {
  const res = await fetch('/api/me', {
    headers: { 'x-app-pin': pin },
  })
  return handleResponse<UserProfile>(res)
}

export async function uploadQuestionImage(
  pin: string,
  file: File
): Promise<OCRResult> {
  const formData = new FormData()
  formData.append('file', file)

  const res = await fetch('/api/ocr', {
    method: 'POST',
    headers: { 'x-app-pin': pin },
    body: formData,
  })
  return handleResponse<OCRResult>(res)
}

export async function solveQuestion(
  pin: string,
  payload: {
    subject: string
    question_text: string
    question_latex?: string | null
    sympy_expr?: string | null
    variable?: string
    input_mode: 'text' | 'image'
  }
): Promise<SolveResponse> {
  const res = await fetch('/api/solve', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-app-pin': pin,
    },
    body: JSON.stringify(payload),
  })
  return handleResponse<SolveResponse>(res)
}

export async function checkPracticeAnswer(
  pin: string,
  payload: {
    session_id: string
    subject: string
    question_text: string
    expected_answer: string
    student_answer: string
    attempt_number: number
    hints_used: number
    is_recall_check?: boolean
  }
): Promise<CheckResponse> {
  const res = await fetch('/api/check', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-app-pin': pin,
    },
    body: JSON.stringify(payload),
  })
  return handleResponse<CheckResponse>(res)
}

export async function fetchDashboard(pin: string): Promise<DashboardResponse> {
  const res = await fetch('/api/dashboard', {
    headers: { 'x-app-pin': pin },
  })
  return handleResponse<DashboardResponse>(res)
}