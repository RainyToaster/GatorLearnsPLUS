"""GatorLearns PLUS+ backend.

Run:  uvicorn app:app --reload --port 8000
Needs GEMINI_API_KEY in the environment or in backend/.env
(free key from Google AI Studio: https://aistudio.google.com/apikey)
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import errors as genai_errors
from pydantic import BaseModel, Field

import prompts
from rag import CourseStore

load_dotenv(Path(__file__).parent / ".env")

# gemini-flash-latest always points to Google's newest Flash model, which is on
# the free tier. To pin a specific model, set GEMINI_MODEL in .env.
MODEL = os.getenv("GEMINI_MODEL", "gemini-flash-latest")
# Tried in order when the main model is overloaded. Comma-separated in .env.
FALLBACK_MODELS = [m.strip() for m in os.getenv(
    "GEMINI_FALLBACK_MODELS", "gemini-flash-lite-latest,gemini-2.5-flash").split(",") if m.strip()]
RETRIES = 2  # tries on the main model before falling back
GENERAL = "General"  # "no course" option: no retrieval, general knowledge only

store = CourseStore()
app = FastAPI(title="GatorLearns PLUS+")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])

_client = None


def client():
    """Create the Gemini client on first use, so a missing key gives a clear message."""
    global _client
    if _client is None:
        key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if not key:
            raise HTTPException(500, "No Gemini API key. Put GEMINI_API_KEY=... in backend/.env and restart the backend.")
        _client = genai.Client(api_key=key)
    return _client


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=20000)


class ChatRequest(BaseModel):
    course: str = GENERAL
    messages: list[Message] = Field(min_length=1, max_length=200)


def clean(messages: list[Message]) -> list[dict]:
    """The conversation must start with the student and alternate roles."""
    out: list[dict] = []
    for m in messages:
        text = m.content.strip()
        if not text:
            continue
        if not out and m.role != "user":
            continue
        if out and out[-1]["role"] == m.role:
            out[-1]["content"] += "\n\n" + text
        else:
            out.append({"role": m.role, "content": text})
    if not out:
        raise HTTPException(400, "The conversation is empty.")
    return out


def to_gemini(messages: list[dict]) -> list[dict]:
    """Gemini calls the assistant role "model"."""
    return [{"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]} for m in messages]


def transcript(messages: list[dict]) -> str:
    who = {"user": "Student", "assistant": "Tutor"}
    return "\n\n".join(f"{who[m['role']]}: {m['content']}" for m in messages)


def _busy(code, msg: str) -> bool:
    """Google's servers are overloaded (temporary), as opposed to a real error."""
    m = msg.lower()
    return code in (500, 503, 504) or "high demand" in m or "overloaded" in m or "unavailable" in m


def call_gemini(contents, system: str, schema: dict | None = None) -> str:
    config = {"system_instruction": system, "max_output_tokens": 8192}
    if schema:
        config["response_mime_type"] = "application/json"
        config["response_json_schema"] = schema

    # Free-tier models are sometimes overloaded ("high demand"). Retry the main
    # model a couple of times, then fall back to the backup models in order.
    attempts = [MODEL] * RETRIES + [m for m in FALLBACK_MODELS if m != MODEL]
    resp, last_busy = None, ""
    for i, model in enumerate(attempts):
        try:
            resp = client().models.generate_content(model=model, contents=contents, config=config)
            break
        except genai_errors.APIError as e:
            msg = str(getattr(e, "message", "") or e)
            code = getattr(e, "code", None)
            if code in (401, 403) or "API key" in msg:
                raise HTTPException(401, "Gemini rejected the API key. Check GEMINI_API_KEY in backend/.env.")
            if code == 404 and model != MODEL:
                continue  # a backup model name isn't available to this key; try the next one
            if code == 404:
                raise HTTPException(502, f"Gemini doesn't recognise the model {MODEL!r}. Check GEMINI_MODEL in backend/.env.")
            if code == 429 or _busy(code, msg):
                last_busy = "limit" if code == 429 else "busy"
                if i + 1 < len(attempts):
                    time.sleep(min(1.5 * (i + 1), 4))
                continue
            raise HTTPException(502, f"Gemini API error: {msg}")
    if resp is None:
        if last_busy == "limit":
            raise HTTPException(429, "Hit the Gemini free-tier limit. Wait a minute and try again.")
        raise HTTPException(503, "Google's Gemini servers are busy right now. Wait a few seconds and press Try again.")
    text = (resp.text or "").strip()
    if not text:
        raise HTTPException(502, "Gemini returned an empty reply. Try rephrasing or try again.")
    return text


def parse_json(text: str) -> dict:
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        raise HTTPException(502, "Gemini didn't return the expected format. Try again.")


@app.get("/api/courses")
def courses():
    return {"courses": [{"id": GENERAL, "name": GENERAL, "files": []}, *store.courses()],
            "embedder": store.embedder.kind, "model": MODEL}


@app.post("/api/chat")
def chat(req: ChatRequest):
    msgs = clean(req.messages)
    if msgs[-1]["role"] != "user":
        raise HTTPException(400, "The last message must be from the student.")

    sources: list[dict] = []
    if req.course != GENERAL:
        # Search with the latest question plus the tutor's previous turn, so
        # short replies like "is it the base case?" still find the right material.
        query = msgs[-1]["content"]
        if len(msgs) >= 2:
            query = msgs[-2]["content"][-400:] + "\n" + query
        try:
            sources = store.search(req.course, query)
        except KeyError:
            raise HTTPException(404, f"No course folder named {req.course!r}.")

    if sources:
        excerpts = "\n\n".join(f"[{s['source']}, part {s['part']}]\n{s['text']}" for s in sources)
        system = prompts.TUTOR_SYSTEM + prompts.COURSE_CONTEXT.format(course=req.course, excerpts=excerpts)
    elif req.course != GENERAL:
        system = prompts.TUTOR_SYSTEM + prompts.COURSE_CONTEXT.format(
            course=req.course, excerpts="(No matching excerpts were found for this message.)")
    else:
        system = prompts.TUTOR_SYSTEM + prompts.NO_COURSE_CONTEXT

    reply = call_gemini(to_gemini(msgs), system)
    return {
        "reply": reply,
        "sources": [{"source": s["source"], "part": s["part"], "score": s["score"], "text": s["text"][:400]} for s in sources],
    }


@app.post("/api/quiz")
def quiz(req: ChatRequest):
    msgs = clean(req.messages)
    prompt = f"Course: {req.course}\n\nConversation:\n\n{transcript(msgs)}\n\nWrite 3 to 5 questions."
    data = parse_json(call_gemini(prompt, prompts.QUIZ_SYSTEM, prompts.QUIZ_SCHEMA))
    qs = []
    for q in data.get("questions", []):
        try:
            if len(q["options"]) == 4 and 0 <= int(q["answer_index"]) <= 3 and q["question"].strip():
                qs.append({**q, "answer_index": int(q["answer_index"]), "explanation": q.get("explanation", "")})
        except (KeyError, TypeError, ValueError, AttributeError):
            continue
    if not qs:
        raise HTTPException(502, "The quiz came back empty. Try again.")
    return {"questions": qs[:5]}


@app.post("/api/summary")
def summary(req: ChatRequest):
    msgs = clean(req.messages)
    prompt = f"Course: {req.course}\n\nConversation:\n\n{transcript(msgs)}"
    data = parse_json(call_gemini(prompt, prompts.SUMMARY_SYSTEM, prompts.SUMMARY_SCHEMA))
    return {
        "concepts": [c for c in data.get("concepts", []) if isinstance(c, dict) and c.get("name")],
        "still_unsure": [str(x) for x in data.get("still_unsure", [])],
        "next_steps": [str(x) for x in data.get("next_steps", [])][:3],
    }
