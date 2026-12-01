// Talks to the FastAPI backend. In development Vite forwards /api to localhost:8000.
async function call(path, body) {
  let res;
  try {
    res = await fetch(path, body === undefined ? undefined : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the backend. Is it running on port 8000?");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const d = data.detail;
    throw new Error(typeof d === 'string' ? d : `Request failed (${res.status})`);
  }
  return data;
}

const strip = messages => messages.map(({ role, content }) => ({ role, content }));

export const getCourses = () => call('/api/courses');
export const sendChat = (course, messages) => call('/api/chat', { course, messages: strip(messages) });
export const makeQuiz = (course, messages) => call('/api/quiz', { course, messages: strip(messages) });
export const makeSummary = (course, messages) => call('/api/summary', { course, messages: strip(messages) });
