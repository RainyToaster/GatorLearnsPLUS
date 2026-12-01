"""Simple retrieval-augmented generation (RAG) over course folders.

Put course material in backend/data/<Course Name>/ as .md, .txt or .pdf files.
Each folder becomes a course in the app. Files are split into overlapping
chunks, embedded, and kept in memory. When a file changes, the course is
re-indexed on the next question.

Embeddings use sentence-transformers (all-MiniLM-L6-v2, runs locally, free).
If that package isn't installed, it falls back to TF-IDF from scikit-learn,
which is less smart but needs no download.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

DATA_DIR = Path(__file__).parent / "data"
EXTS = {".md", ".txt", ".pdf"}
CHUNK_CHARS = 900
OVERLAP_CHARS = 150


def read_file(path: Path) -> str:
    if path.suffix.lower() == ".pdf":
        from pypdf import PdfReader

        return "\n\n".join((p.extract_text() or "") for p in PdfReader(str(path)).pages)
    return path.read_text(encoding="utf-8", errors="ignore")


def chunk_text(text: str, size: int = CHUNK_CHARS, overlap: int = OVERLAP_CHARS) -> list[str]:
    """Split on paragraphs, packing them into chunks of about `size` characters.
    Each chunk starts with the tail of the previous one so ideas aren't cut in half."""
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    cur = ""
    for p in paras:
        while len(p) > size:  # very long paragraph: hard split
            head, p = p[:size], p[size - overlap:]
            if cur:
                chunks.append(cur)
                cur = ""
            chunks.append(head)
        if cur and len(cur) + len(p) + 2 > size:
            chunks.append(cur)
            cur = cur[-overlap:] + "\n\n" + p
        else:
            cur = f"{cur}\n\n{p}" if cur else p
    if cur:
        chunks.append(cur)
    return chunks


class Embedder:
    def __init__(self) -> None:
        try:
            from sentence_transformers import SentenceTransformer

            self.model = SentenceTransformer("all-MiniLM-L6-v2")
            self.kind = "sentence-transformers"
        except Exception:
            self.model = None
            self.kind = "tfidf"

    def fit_transform(self, texts: list[str]):
        if self.model is not None:
            return None, self.model.encode(texts, normalize_embeddings=True)
        from sklearn.feature_extraction.text import TfidfVectorizer

        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), sublinear_tf=True)
        return vec, vec.fit_transform(texts)

    def query(self, fitted, text: str):
        if self.model is not None:
            return self.model.encode([text], normalize_embeddings=True)
        return fitted.transform([text])


@dataclass
class CourseIndex:
    stamp: tuple
    chunks: list[dict] = field(default_factory=list)
    fitted: object = None
    matrix: object = None


class CourseStore:
    def __init__(self, data_dir: Path = DATA_DIR) -> None:
        self.data_dir = data_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.embedder = Embedder()
        self.indexes: dict[str, CourseIndex] = {}

    def courses(self) -> list[dict]:
        out = []
        for d in sorted(p for p in self.data_dir.iterdir() if p.is_dir() and not p.name.startswith(".")):
            files = [f.name for f in sorted(d.rglob("*")) if f.suffix.lower() in EXTS]
            out.append({"id": d.name, "name": d.name, "files": files})
        return out

    def _files(self, course: str) -> list[Path]:
        d = (self.data_dir / course).resolve()
        if d.parent != self.data_dir.resolve() or not d.is_dir():
            raise KeyError(course)
        return [f for f in sorted(d.rglob("*")) if f.suffix.lower() in EXTS]

    def _index(self, course: str) -> CourseIndex:
        files = self._files(course)
        stamp = tuple((str(f), f.stat().st_mtime) for f in files)
        idx = self.indexes.get(course)
        if idx and idx.stamp == stamp:
            return idx
        chunks = []
        for f in files:
            for i, c in enumerate(chunk_text(read_file(f))):
                chunks.append({"source": f.name, "part": i + 1, "text": c})
        idx = CourseIndex(stamp=stamp, chunks=chunks)
        if chunks:
            idx.fitted, idx.matrix = self.embedder.fit_transform([c["text"] for c in chunks])
        self.indexes[course] = idx
        return idx

    def search(self, course: str, query: str, k: int = 3, min_score: float = 0.05) -> list[dict]:
        idx = self._index(course)
        if not idx.chunks or not query.strip():
            return []
        q = self.embedder.query(idx.fitted, query)
        scores = np.asarray((idx.matrix @ q.T)).ravel() if self.embedder.model is not None \
            else (idx.matrix @ q.T).toarray().ravel()
        best = np.argsort(-scores)[:k]
        return [{**idx.chunks[i], "score": round(float(scores[i]), 3)} for i in best if scores[i] >= min_score]
