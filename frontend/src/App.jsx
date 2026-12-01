import { useEffect, useRef, useState } from 'react';
import Sidebar from './Sidebar.jsx';
import SessionCard from './SessionCard.jsx';
import { getCourses } from './api.js';
import { GENERAL, load, newSession, save } from './storage.js';

function Logo() {
  return (
    <span className="logo" aria-hidden="true">
      <img src="/gator.png" alt="" width="48" height="48" />
      <span className="logoplus">+</span>
    </span>
  );
}

export default function App() {
  const [data, setData] = useState(load);
  const [courses, setCourses] = useState([GENERAL]);
  const [backend, setBackend] = useState({ state: 'checking', text: 'Connecting to tutor…' });
  const [sideOpen, setSideOpen] = useState(() => localStorage.getItem('gatorlearns-side') !== '0');
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => { save(data); }, [data]);
  useEffect(() => { try { localStorage.setItem('gatorlearns-side', sideOpen ? '1' : '0'); } catch { /* ignore */ } }, [sideOpen]);

  useEffect(() => {
    getCourses()
      .then(r => {
        setCourses(r.courses.map(c => c.name));
        setBackend({ state: 'on', text: `Tutor connected · ${r.courses.length - 1} ${r.courses.length === 2 ? 'course' : 'courses'}` });
      })
      .catch(e => setBackend({ state: 'off', text: e.message }));
  }, []);

  const current = data.sessions.find(s => s.id === data.sel);

  // Update one session by id with a function, so replies that arrive late
  // still land in the right session even if you've clicked away.
  const updateSession = id => fn => setData(d => ({ ...d, sessions: d.sessions.map(s => (s.id === id ? fn(s) : s)) }));

  function addSession(course) {
    const pick = course || current?.course || courses.find(c => c !== GENERAL) || GENERAL;
    const s = newSession(pick);
    setData(d => ({ sessions: [...d.sessions, s], sel: s.id }));
    if (window.innerWidth <= 760) setSideOpen(false);
  }

  function select(id) {
    setData(d => ({ ...d, sel: id }));
    if (window.innerWidth <= 760) setSideOpen(false);
  }

  function remove(id) {
    const i = data.sessions.findIndex(s => s.id === id);
    const gone = data.sessions[i];
    setData(d => {
      const rest = d.sessions.filter(s => s.id !== id);
      return { sessions: rest, sel: rest[Math.max(0, i - 1)]?.id || null };
    });
    clearTimeout(toastTimer.current);
    setToast({ text: `Deleted "${gone.title || 'Untitled session'}"`, undo: () => setData(d => {
      const s = [...d.sessions]; s.splice(i, 0, gone); return { sessions: s, sel: gone.id };
    }) });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }

  return (
    <>
      <header className="bar">
        <button type="button" className="sidetog" aria-controls="side" aria-expanded={sideOpen}
          aria-label={sideOpen ? 'Hide session list' : 'Show session list'} title={sideOpen ? 'Hide session list' : 'Show session list'}
          onClick={() => setSideOpen(o => !o)}><span aria-hidden="true">☰</span></button>
        <Logo />
        <h1>GatorLearns <span className="plus">PLUS+</span></h1>
        <span className="sync"><i className={backend.state} />{backend.text}</span>
      </header>
      <div className={`shell${sideOpen ? '' : ' collapsed'}`}>
        <aside id="side">
          <Sidebar sessions={data.sessions} sel={data.sel} courseNames={courses} onSelect={select} onNew={addSession} />
        </aside>
        <main>
          {current ? (
            <SessionCard key={current.id} session={current} courseNames={courses}
              update={updateSession(current.id)} onDelete={() => remove(current.id)} />
          ) : (
            <div className="blank">
              <h2>No session selected</h2>
              <p>Pick a session from the list on the left, or start a new one.</p>
              <button type="button" className="pri" onClick={() => addSession(null)}>Start a study session</button>
            </div>
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button type="button" onClick={() => { toast.undo(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </>
  );
}
