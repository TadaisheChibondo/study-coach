import re
from typing import Optional

from sympy import (
    Eq,
    Float,
    Integer,
    Rational,
    Symbol,
    cos,
    exp,
    log,
    pi,
    simplify,
    sin,
    solve,
    sqrt,
    tan,
)
from sympy.parsing.sympy_parser import (
    convert_xor,
    implicit_multiplication_application,
    parse_expr,
    standard_transformations,
)

# Restrict allowed characters and tokens before parsing
_SAFE_RE = re.compile(r"^[0-9a-zA-Z\s\+\-\*/\^\(\)\.,=]+$")
_BLOCKED_TOKENS = (
    "__",
    "import",
    "exec",
    "eval",
    "open",
    "lambda",
    "getattr",
    "setattr",
    "globals",
    "locals",
    "os",
    "sys",
)

_TRANSFORMS = standard_transformations + (
    implicit_multiplication_application,
    convert_xor,  # Lets students type x^2 instead of x**2
)

_SAFE_LOCALS = {
    "x": Symbol("x"),
    "y": Symbol("y"),
    "z": Symbol("z"),
    "a": Symbol("a"),
    "b": Symbol("b"),
    "c": Symbol("c"),
    "n": Symbol("n"),
    "t": Symbol("t"),
    "sqrt": sqrt,
    "sin": sin,
    "cos": cos,
    "tan": tan,
    "log": log,
    "exp": exp,
    "pi": pi,
}

_SAFE_GLOBALS = {
    "__builtins__": {},
    "Integer": Integer,
    "Float": Float,
    "Rational": Rational,
    "Symbol": Symbol,
}


def _normalize_symbols(raw: str) -> str:
    """Convert common unicode math characters into ASCII before regex validation."""
    return (
        raw.strip()
        .replace("×", "*")
        .replace("÷", "/")
        .replace("−", "-")
        .replace("–", "-")
    )


def safe_parse(raw: str):
    cleaned = _normalize_symbols(raw)
    if not cleaned or len(cleaned) > 120:
        raise ValueError("Expression empty or too long.")
    if not _SAFE_RE.match(cleaned):
        raise ValueError(f"Unsupported characters in expression: {cleaned}")
    lowered = cleaned.lower()
    if any(tok in lowered for tok in _BLOCKED_TOKENS):
        raise ValueError("Disallowed token detected.")
    return parse_expr(
        cleaned,
        local_dict=_SAFE_LOCALS,
        global_dict=_SAFE_GLOBALS,
        transformations=_TRANSFORMS,
        evaluate=True,
    )


def _split_answer_list(ans: str) -> list[str]:
    """Handles 'x = 2, x = 3' or '2, 3' or 'x = 4'."""
    parts = [p.strip() for p in ans.split(",") if p.strip()]
    normalized = []
    for p in parts:
        if "=" in p:
            _, rhs = p.split("=", 1)
            normalized.append(rhs.strip())
        else:
            normalized.append(p)
    return normalized


def _values_match(a, b) -> bool:
    if simplify(a - b) == 0:
        return True
    try:
        return abs(complex((a - b).evalf())) < 1e-6
    except Exception:
        return False


def verify_equation_answer(
    problem_expr: str,
    proposed_answer: str,
    variable_name: str = "x",
) -> Optional[bool]:
    """
    Returns:
      True  -> SymPy confirms proposed_answer matches the exact solution.
      False -> SymPy proves proposed_answer is wrong.
      None  -> Problem isn't cleanly verifiable by single-equation SymPy (word problems, proofs, etc.).
    """
    if not problem_expr or not proposed_answer:
        return None
    try:
        var = _SAFE_LOCALS.get(variable_name, Symbol(variable_name))
        if "=" in problem_expr:
            lhs_str, rhs_str = problem_expr.split("=", 1)
            lhs = safe_parse(lhs_str)
            rhs = safe_parse(rhs_str)
            true_sols = solve(Eq(lhs, rhs), var)
            if not true_sols:
                return None

            proposed_parts = _split_answer_list(proposed_answer)
            proposed_vals = [safe_parse(p) for p in proposed_parts]
            if len(proposed_vals) != len(true_sols):
                return False

            remaining = list(proposed_vals)
            for ts in true_sols:
                matched = False
                for i, pv in enumerate(remaining):
                    if _values_match(ts, pv):
                        remaining.pop(i)
                        matched = True
                        break
                if not matched:
                    return False
            return True
        else:
            # Arithmetic or algebraic simplification (e.g., '3/4 + 1/2' or '(x+2)^2')
            expr_val = safe_parse(problem_expr)
            ans_parts = _split_answer_list(proposed_answer)
            if len(ans_parts) != 1:
                return None
            ans_val = safe_parse(ans_parts[0])
            return _values_match(expr_val, ans_val)
    except Exception:
        return None


def check_student_answer(expected_answer: str, student_answer: str) -> Optional[bool]:
    """Compares a student's typed answer against the verified expected answer."""
    try:
        exp_parts = _split_answer_list(expected_answer)
        stu_parts = _split_answer_list(student_answer)
        if not exp_parts or len(exp_parts) != len(stu_parts):
            return False

        remaining = [safe_parse(s) for s in stu_parts]
        for ep in exp_parts:
            ev = safe_parse(ep)
            matched = False
            for i, sv in enumerate(remaining):
                if _values_match(ev, sv):
                    remaining.pop(i)
                    matched = True
                    break
            if not matched:
                return False
        return True
    except Exception:
        return None