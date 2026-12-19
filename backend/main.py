import os
from datetime import date, datetime, timedelta, timezone
from typing import List, Optional
from urllib.parse import quote_plus
import traceback

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from supabase import Client, create_client

from math_verifier import check_student_answer, verify_equation_answer

load_dotenv()

GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
gemini_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
supabase: Client = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

app = FastAPI(title="Study Coach API")

# Allow Vite dev server during local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Auth Helper (Lightweight 4-digit PIN) ----------
def get_role_from_pin(x_app_pin: str = Header(..., alias="x-app-pin")) -> str:
    pin_map = {
        os.getenv("SISTER_PIN", ""): "sister",
        os.getenv("NIECE_PIN", ""): "niece",
        os.getenv("ADMIN_PIN", ""): "admin",
    }
    role = pin_map.get(x_app_pin)
    if not role or not x_app_pin:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    return role


# ---------- Pydantic Schemas ----------
class OCRResult(BaseModel):
    subject_guess: str = Field(
        description="e.g., Mathematics, Combined Science, Physics, Chemistry, English"
    )
    plain_text: str = Field(
        description="Clean plain-text transcription of the full question"
    )
    latex: Optional[str] = Field(
        None, description="Main math equation in LaTeX without $ delimiters, or null"
    )
    sympy_expr: Optional[str] = Field(
        None,
        description="SymPy-friendly expression or equation using * and ** (e.g., '2*x + 5 = 13'), or null if word problem/non-math",
    )
    variable: str = Field(default="x", description="Main variable to solve for, if any")
    confidence_note: Optional[str] = Field(
        None, description="Short note if any handwritten digit or symbol looked unclear"
    )


class PracticeQuestion(BaseModel):
    question_text: str
    question_latex: Optional[str] = None
    sympy_problem_expr: Optional[str] = Field(
        None,
        description="SymPy equation/expr to verify expected_answer (e.g. '3*x - 4 = 11'), or null if non-math",
    )
    variable: str = Field(default="x")
    expected_answer: str = Field(
        description="Concise final answer only (e.g., '5' or '2, 3' or short model answer for non-math)"
    )
    hints: List[str] = Field(
        description="2 progressive hints without revealing the final answer"
    )


class TutorResponse(BaseModel):
    topic: str
    step_by_step_markdown: str = Field(
        description="Clear step-by-step explanation for a Form 3 student. Use $...$ and $$...$$ for math."
    )
    ai_final_answer: str = Field(
        description="Concise final answer only, or short summary for non-math"
    )
    sympy_problem_expr: Optional[str] = Field(
        None, description="SymPy expression/equation matching the user's question, or null"
    )
    variable: str = Field(default="x")
    youtube_search_query: str = Field(
        description="Short YouTube search query for this exact concept (never a URL)"
    )
    practice_questions: List[PracticeQuestion] = Field(
        description="Exactly 3 new unseen practice questions of increasing difficulty"
    )


class SolveRequest(BaseModel):
    subject: str
    question_text: str
    question_latex: Optional[str] = None
    sympy_expr: Optional[str] = None
    variable: str = "x"
    input_mode: str = "text"


class CheckRequest(BaseModel):
    session_id: str
    subject: str
    question_text: str
    expected_answer: str
    student_answer: str
    attempt_number: int = 1
    hints_used: int = 0
    is_recall_check: bool = False


class NonMathGrade(BaseModel):
    is_correct: bool
    feedback: str = Field(
        description="1-2 encouraging sentences explaining why right or what to fix"
    )


# ---------- Routes ----------
@app.get("/api/health")
def health():
    return {"status": "ok", "model": GEMINI_MODEL}


@app.get("/api/me")
def who_am_i(role: str = Depends(get_role_from_pin)):
    if role == "admin":
        return {"role": "admin", "display_name": "Admin"}
    student = (
        supabase.table("students")
        .select("display_name, slug, grade_level, syllabus, total_xp, current_streak")
        .eq("slug", role)
        .single()
        .execute()
        .data
    )
    return {"role": role, **student}


@app.post("/api/ocr", response_model=OCRResult)
@app.post("/api/ocr", response_model=OCRResult)
async def extract_question_from_image(
    file: UploadFile = File(...),
    role: str = Depends(get_role_from_pin),
):
    content_type = (file.content_type or "image/jpeg").lower()
    if content_type == "image/jpg":
        content_type = "image/jpeg"

    if content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type ({content_type}). Upload a JPG, PNG, or WEBP image.",
        )

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image was empty.")
    if len(image_bytes) > 4 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Image is too large even after compression. Try cropping closer to the question.",
        )

    prompt = (
        "Read this student's notebook or textbook question carefully. "
        "Transcribe it faithfully without solving it. "
        "Return clean plain_text, LaTeX (no $ signs) if math is present, "
        "and a SymPy-safe expression using explicit multiplication '*' and powers '**' "
        "(e.g., '2*x + 5 = 13') whenever the problem is a pure equation or arithmetic/algebra expression. "
        "Flag any blurry symbol in confidence_note."
    )

    try:
        resp = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[
                prompt,
                types.Part.from_bytes(data=image_bytes, mime_type=content_type),
            ],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=OCRResult,
                temperature=0.0,
            ),
        )
        if not resp.text:
            raise ValueError("AI returned an empty response. Try a clearer photo.")
        return OCRResult.model_validate_json(resp.text)
    except HTTPException:
        raise
    except Exception as exc:
        traceback.print_exc()
        raise HTTPException(
            status_code=502,
            detail=f"Could not read photo: {str(exc)[:180]}",
        )

@app.post("/api/solve")
def solve_question(req: SolveRequest, role: str = Depends(get_role_from_pin)):
    student_slug = "sister" if role == "admin" else role
    student = (
        supabase.table("students")
        .select("*")
        .eq("slug", student_slug)
        .single()
        .execute()
        .data
    )

    system_instruction = (
        f"You are a warm, patient tutor for a 14-year-old ({student['grade_level']}, "
        f"{student['syllabus']} syllabus). Explain step by step clearly so the student "
        "learns the method instead of copying. Never output YouTube URLs — only provide "
        "a clean youtube_search_query. Generate 3 unseen practice questions (easy, medium, slightly harder) "
        "with explicit SymPy expressions whenever the subject is Mathematics."
    )

    user_prompt = (
        f"Subject: {req.subject}\n"
        f"Question: {req.question_text}\n"
        f"Extracted LaTeX: {req.question_latex or 'None'}\n"
        f"SymPy expression hint: {req.sympy_expr or 'None'}"
    )

    resp = gemini_client.models.generate_content(
        model=GEMINI_MODEL,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            response_mime_type="application/json",
            response_schema=TutorResponse,
            temperature=0.2,
        ),
    )
    tutor = TutorResponse.model_validate_json(resp.text)

    # ---- Deterministic SymPy Verification ----
    expr_to_check = req.sympy_expr or tutor.sympy_problem_expr
    sympy_ok = None
    if req.subject.lower().startswith("math") and expr_to_check:
        sympy_ok = verify_equation_answer(
            expr_to_check, tutor.ai_final_answer, tutor.variable
        )

    # Verify each generated practice question and drop any where SymPy catches an AI error
    verified_practice = []
    for pq in tutor.practice_questions:
        pq_dict = pq.model_dump()
        if req.subject.lower().startswith("math") and pq.sympy_problem_expr:
            pq_check = verify_equation_answer(
                pq.sympy_problem_expr, pq.expected_answer, pq.variable
            )
            pq_dict["sympy_verified"] = pq_check
            if pq_check is False:
                continue
        else:
            pq_dict["sympy_verified"] = None
        verified_practice.append(pq_dict)

    # Save session to Supabase
    session_row = (
        supabase.table("study_sessions")
        .insert(
            {
                "student_id": student["id"],
                "subject": req.subject,
                "topic": tutor.topic,
                "original_question": req.question_text,
                "input_mode": req.input_mode,
                "question_latex": req.question_latex,
                "solution_summary": tutor.step_by_step_markdown,
                "solution_sympy_expr": expr_to_check,
                "ai_final_answer": tutor.ai_final_answer,
                "sympy_verified": sympy_ok,
                "youtube_search_query": tutor.youtube_search_query,
            }
        )
        .execute()
    )
    session_id = session_row.data[0]["id"]

    return {
        "session_id": session_id,
        "topic": tutor.topic,
        "step_by_step_markdown": tutor.step_by_step_markdown,
        "ai_final_answer": tutor.ai_final_answer,
        "sympy_verified": sympy_ok,
        "youtube_search_url": f"https://www.youtube.com/results?search_query={quote_plus(tutor.youtube_search_query)}",
        "youtube_search_query": tutor.youtube_search_query,
        "practice_questions": verified_practice,
    }


@app.post("/api/check")
def check_practice_attempt(req: CheckRequest, role: str = Depends(get_role_from_pin)):
    student_slug = "sister" if role == "admin" else role
    student = (
        supabase.table("students")
        .select("*")
        .eq("slug", student_slug)
        .single()
        .execute()
        .data
    )

    is_correct = False
    checked_by = "sympy"
    feedback = ""

    # 1. Deterministic SymPy check first for math
    if req.subject.lower().startswith("math"):
        sympy_result = check_student_answer(req.expected_answer, req.student_answer)
        if sympy_result is not None:
            is_correct = sympy_result
            feedback = (
                "Spot on! Your answer is mathematically correct."
                if is_correct
                else "Not quite — double-check your signs or unlock a hint."
            )
        else:
            checked_by = "gemini"
    else:
        checked_by = "gemini"

    # 2. Gemini rubric fallback for non-math or word answers
    if checked_by == "gemini":
        grade_resp = gemini_client.models.generate_content(
            model=GEMINI_MODEL,
            contents=(
                f"Question: {req.question_text}\n"
                f"Reference Answer: {req.expected_answer}\n"
                f"Student Answer: {req.student_answer}\n"
                "Judge if the student showed correct understanding for a Form 3 student."
            ),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=NonMathGrade,
                temperature=0.0,
            ),
        )
        graded = NonMathGrade.model_validate_json(grade_resp.text)
        is_correct = graded.is_correct
        feedback = graded.feedback

    # 3. Anti-gaming XP calculation (rewards first-try independent mastery)
    xp = 0
    next_review = None
    if is_correct:
        base = 25 if req.is_recall_check else 20
        attempt_penalty = (req.attempt_number - 1) * 5
        hint_penalty = req.hints_used * 5
        xp = max(5, base - attempt_penalty - hint_penalty)
        next_review = (datetime.now(timezone.utc) + timedelta(hours=48)).isoformat()

    # Log attempt
    supabase.table("practice_attempts").insert(
        {
            "session_id": req.session_id,
            "student_id": student["id"],
            "question_text": req.question_text,
            "expected_answer": req.expected_answer,
            "student_answer": req.student_answer,
            "checked_by": checked_by,
            "is_correct": is_correct,
            "attempt_number": req.attempt_number,
            "hints_used": req.hints_used,
            "xp_awarded": xp,
            "is_recall_check": req.is_recall_check,
            "next_review_at": next_review,
        }
    ).execute()

    # Flag for your attention after 3 failed attempts
    needs_help = (not is_correct) and req.attempt_number >= 3
    if needs_help:
        supabase.table("study_sessions").update({"needs_human_help": True}).eq(
            "id", req.session_id
        ).execute()

    # Update XP & daily streak
    new_total_xp = student["total_xp"] + xp
    new_streak = student["current_streak"]
    if xp > 0:
        today = date.today()
        last_str = student.get("last_study_date")
        if last_str:
            last_dt = date.fromisoformat(last_str)
            if last_dt == today - timedelta(days=1):
                new_streak += 1
            elif last_dt < today - timedelta(days=1):
                new_streak = 1
        else:
            new_streak = 1

        supabase.table("students").update(
            {
                "total_xp": new_total_xp,
                "current_streak": new_streak,
                "last_study_date": today.isoformat(),
            }
        ).eq("id", student["id"]).execute()

    return {
        "is_correct": is_correct,
        "checked_by": checked_by,
        "feedback": feedback,
        "xp_awarded": xp,
        "total_xp": new_total_xp,
        "current_streak": new_streak,
        "needs_human_help": needs_help,
    }


@app.get("/api/dashboard")
def get_dashboard(role: str = Depends(get_role_from_pin)):
    if role != "admin":
        raise HTTPException(status_code=403, detail="Admin PIN required.")

    students = supabase.table("students").select("*").order("slug").execute().data
    sessions = (
        supabase.table("study_sessions")
        .select(
            "id, student_id, subject, topic, original_question, sympy_verified, needs_human_help, created_at"
        )
        .order("created_at", desc=True)
        .limit(40)
        .execute()
        .data
    )
    attempts = (
        supabase.table("practice_attempts")
        .select("student_id, is_correct, attempt_number, xp_awarded, created_at")
        .order("created_at", desc=True)
        .limit(200)
        .execute()
        .data
    )

    summary = []
    for st in students:
        st_attempts = [a for a in attempts if a["student_id"] == st["id"]]
        first_tries = [a for a in st_attempts if a["attempt_number"] == 1]
        accuracy = (
            round(
                100
                * sum(1 for a in first_tries if a["is_correct"])
                / len(first_tries)
            )
            if first_tries
            else 0
        )
        st_sessions = [s for s in sessions if s["student_id"] == st["id"]]
        summary.append(
            {
                "id": st["id"],
                "name": st["display_name"],
                "grade_level": st["grade_level"],
                "syllabus": st["syllabus"],
                "total_xp": st["total_xp"],
                "streak": st["current_streak"],
                "first_try_accuracy": accuracy,
                "sessions_logged": len(st_sessions),
                "stuck_topics": [
                    s["topic"] for s in st_sessions if s["needs_human_help"]
                ],
                "recent_topics": st_sessions[:5],
            }
        )

    return {"students": summary}