export interface UserProfile {
  role: 'sister' | 'niece' | 'admin'
  display_name: string
  slug?: string
  grade_level?: string
  syllabus?: string
  total_xp?: number
  current_streak?: number
}

export interface OCRResult {
  subject_guess: string
  plain_text: string
  latex: string | null
  sympy_expr: string | null
  variable: string
  confidence_note: string | null
}

export interface PracticeQuestion {
  question_text: string
  question_latex: string | null
  sympy_problem_expr: string | null
  variable: string
  expected_answer: string
  hints: string[]
  sympy_verified: boolean | null
}

export interface SolveResponse {
  session_id: string
  topic: string
  step_by_step_markdown: string
  ai_final_answer: string
  sympy_verified: boolean | null
  youtube_search_url: string
  youtube_search_query: string
  practice_questions: PracticeQuestion[]
}

export interface CheckResponse {
  is_correct: boolean
  checked_by: 'sympy' | 'gemini'
  feedback: string
  xp_awarded: number
  total_xp: number
  current_streak: number
  needs_human_help: boolean
}

export interface DashboardSession {
  id: string
  student_id: string
  subject: string
  topic: string
  original_question: string
  sympy_verified: boolean | null
  needs_human_help: boolean
  created_at: string
}

export interface DashboardStudent {
  id: string
  name: string
  grade_level: string
  syllabus: string
  total_xp: number
  streak: number
  first_try_accuracy: number
  sessions_logged: number
  stuck_topics: string[]
  recent_topics: DashboardSession[]
}

export interface DashboardResponse {
  students: DashboardStudent[]
}