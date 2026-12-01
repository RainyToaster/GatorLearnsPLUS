import { useState } from 'react';
import { courseColor, status, STATUS, fmtDate } from './storage.js';

const SORTS = {
  new: ['Newest first', (a, b) => b.created.localeCompare(a.created)],
  old: ['Oldest first', (a, b) => a.created.localeCompare(b.created)],
  az: ['Title A to Z', (a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled', undefined, { numeric: true })],
};

function Tally({ sessions }) {
  const quizzes = sessions.flatMap(s => s.quizzes);
  const right = quizzes.reduce((n, q) => n + q.score, 0);
  const total = quizzes.reduce((n, q) => n + q.total, 0);
  return (
    <div className="tally" aria-live="polite">
      <span className="tnum">{sessions.length}</span>
      <span className="tlab">study {sessions.length === 1 ? 'session' : 'sessions'}</span>
      <div className="tsub">
        <span><b>{quizzes.length}</b> {quizzes.length === 1 ? 'quiz' : 'quizzes'} taken</span>
        <span><b>{total ? Math.round((100 * right) / total) + '%' : '–'}</b> avg score</span>
      </div>
    </div>
  );
}

export default function Sidebar({ sessions, sel, courseNames, onSelect, onNew }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState('new');
  const [course, setCourse] = useState('');
  const [open, setOpen] = useState(() => new Set());
  const [closed, setClosed] = useState(() => new Set());

  const query = q.trim().toLowerCase();
  const filtering = !!query || !!course;
  const shown = sessions.filter(s =>
    (!course || s.course === course) &&
    (!query || [s.title, s.course, ...s.messages.map(m => m.content)].join(' ').toLowerCase().includes(query)));

  // Every course that has sessions gets a folder, in the order the backend lists them.
  const names = [...courseNames, ...sessions.map(s => s.course).filter(c => !courseNames.includes(c))];
  const current = sessions.find(s => s.id === sel);
  const isOpen = c => filtering || open.has(c) || (current?.course === c && !closed.has(c));
  const toggle = c => {
    const now = isOpen(c);
    setOpen(o => { const n = new Set(o); now ? n.delete(c) : n.add(c); return n; });
    setClosed(o => { const n = new Set(o); now ? n.add(c) : n.delete(c); return n; });
  };

  const groups = names.map(c => [c, shown.filter(s => s.course === c).sort(SORTS[sort][1])]).filter(([, l]) => l.length);

  return (
    <>
      <Tally sessions={sessions} />
      <button type="button" className="addrow" onClick={() => onNew(course || null)}>
        New study session <span className="plusbox" aria-hidden="true">+</span>
      </button>
      <div className="search">
        <input type="search" placeholder="Search sessions" aria-label="Search sessions" value={q} onChange={e => setQ(e.target.value)} />
        <div className="filters">
          <label>Sort by
            <select value={sort} onChange={e => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
          <label>Course
            <select value={course} onChange={e => setCourse(e.target.value)}>
              <option value="">All courses</option>
              {names.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        {(filtering || sort !== 'new') && (
          <button type="button" className="linkbtn" onClick={() => { setQ(''); setCourse(''); setSort('new'); }}>Clear filters</button>
        )}
      </div>
      <nav aria-label="Sessions by course">
        {groups.map(([c, list]) => (
          <div className="grp" key={c} style={{ '--g': courseColor(c, courseNames) }}>
            <button type="button" aria-expanded={isOpen(c)} onClick={() => toggle(c)}>
              <span className="gname">{c}<span className="sc">{c === 'General' ? 'Any topic' : 'Course material'}</span></span>
              <span className="n">{list.length}</span>
              <span className="chev" aria-hidden="true">▾</span>
            </button>
            {isOpen(c) && (
              <ul className="items">
                {list.map(s => (
                  <li key={s.id}>
                    <button type="button" aria-current={s.id === sel} onClick={() => onSelect(s.id)}>
                      <i className={`dot ${status(s)}`} title={STATUS[status(s)]} />
                      <span className="kn">{s.title || 'Untitled session'}</span>
                      <span className="rx">{fmtDate(s.created)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        {!groups.length && (
          <p className="nomatch">{filtering ? 'No sessions match.' : 'No sessions yet. Start one above and it will show up here, sorted by course.'}</p>
        )}
      </nav>
      <div className="legend">
        <span><i className="dot" />Not started</span>
        <span><i className="dot active" />In progress</span>
        <span><i className="dot quizzed" />Quizzed</span>
      </div>
    </>
  );
}
