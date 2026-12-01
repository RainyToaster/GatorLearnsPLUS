// Sessions are saved in the browser (localStorage), like the kit tracker.
const KEY = 'gatorlearns-plus';

export const GENERAL = 'General';
const COLORS = ['#463077', '#c99700', '#1f6fd1', '#1a8a43', '#d86f00', '#c94477', '#0e7c86', '#7a1f2b'];

export function courseColor(name, courseNames) {
  if (name === GENERAL) return '#7d8592';
  const i = courseNames.filter(c => c !== GENERAL).indexOf(name);
  return COLORS[(i < 0 ? 0 : i) % COLORS.length];
}

export const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function newSession(course) {
  return { id: newId(), title: '', course, created: new Date().toISOString(), messages: [], sources: [], quiz: null, quizzes: [], summary: null };
}

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && Array.isArray(d.sessions)) return d;
  } catch { /* ignore */ }
  return { sessions: [], sel: null };
}

export function save(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
}

export function status(s) {
  if (s.quizzes.length) return 'quizzed';
  if (s.messages.length) return 'active';
  return 'new';
}

export const STATUS = { new: 'Not started', active: 'In progress', quizzed: 'Quizzed' };

export function autoTitle(text) {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > 48 ? t.slice(0, 45).replace(/\s\S*$/, '') + '…' : t;
}

export const fmtDate = iso => {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};
