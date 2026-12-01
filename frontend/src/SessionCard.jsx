import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Rich from './Rich.jsx';
import { sendChat, makeQuiz, makeSummary } from './api.js';
import { autoTitle, courseColor, fmtDate, GENERAL } from './storage.js';

const STARTERS = {
  [GENERAL]: ["Give me a crash course on a new topic", "I'm stuck on a homework problem", "Check my understanding of something"],
  course: ["I'm stuck on a problem from this class", "Explain a concept from lecture", "Give me a crash course on this course's basics"],
};

function Chat({ session, update }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef(null);
  const msgs = session.messages;

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, busy, err]);

  async function ask(history) {
    setBusy(true); setErr('');
    try {
      const r = await sendChat(session.course, history);
      update(s => ({ ...s, messages: [...s.messages, { role: 'assistant', content: r.reply }], sources: r.sources || [] }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  function send(raw) {
    const t = raw.trim();
    if (!t || busy) return;
    const history = [...msgs, { role: 'user', content: t }];
    update(s => ({ ...s, messages: history, title: s.title || autoTitle(t) }));
    setText('');
    ask(history);
  }

  const lastIsUser = msgs.length && msgs[msgs.length - 1].role === 'user';
  const starters = STARTERS[session.course === GENERAL ? GENERAL : 'course'];

  return (
    <section className="box chatbox" aria-label="Conversation">
      <div className="dhead">Conversation</div>
      <div className="msgs" aria-live="polite">
        {!msgs.length && (
          <div className="starters">
            <h3>What are we working on?</h3>
            <p>Tell me what you already know or what you've tried. I'll help you work it out, without just handing you the answer.</p>
            <div className="row">{starters.map(s => <button key={s} type="button" onClick={() => setText(s + ': ')}>{s}</button>)}</div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <span className="who">{m.role === 'user' ? 'You' : 'Tutor'}</span>
            {m.role === 'assistant' ? <Rich text={m.content} /> : <p style={{ whiteSpace: 'pre-wrap' }}>{m.content}</p>}
          </div>
        ))}
        {busy && <div className="typing">Tutor is thinking…</div>}
        {err && (
          <div className="msg err" role="alert">
            <p>{err}</p>
            {lastIsUser && <button type="button" onClick={() => ask(msgs)}>Try again</button>}
          </div>
        )}
        <div ref={end} />
      </div>
      <form className="composer" onSubmit={e => { e.preventDefault(); send(text); }}>
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }}
          placeholder="Type your question or your answer. Enter to send, Shift+Enter for a new line."
          aria-label="Message the tutor"
          rows={2}
        />
        <button type="submit" className="pri" disabled={busy || !text.trim()}>Send</button>
      </form>
    </section>
  );
}

function QuizBox({ session, update, onClose }) {
  const { questions, picks, checked } = session.quiz;
  const score = questions.reduce((n, q, i) => n + (picks[i] === q.answer_index ? 1 : 0), 0);
  const pick = (qi, oi) => !checked && update(s => {
    const p = [...s.quiz.picks]; p[qi] = oi;
    return { ...s, quiz: { ...s.quiz, picks: p } };
  });
  const check = () => update(s => ({
    ...s,
    quiz: { ...s.quiz, checked: true },
    quizzes: [...s.quizzes, { score, total: questions.length, date: new Date().toISOString() }],
  }));
  const answered = picks.filter(p => p !== null && p !== undefined).length;

  return (
    <section className="box quizbox" aria-label="Quiz">
      <div className="dhead">Quiz on this session</div>
      <ol className="qlist">
        {questions.map((q, qi) => (
          <li key={qi}>
            <p className="qtext">{q.question}</p>
            <div className="opts">
              {q.options.map((o, oi) => {
                let cls = 'opt';
                if (checked && oi === q.answer_index) cls += ' right';
                else if (checked && picks[qi] === oi) cls += ' wrong';
                return <button key={oi} type="button" className={cls} aria-pressed={picks[qi] === oi} onClick={() => pick(qi, oi)}>{o}</button>;
              })}
            </div>
            {checked && (
              <p className="expl">
                {picks[qi] === q.answer_index ? <b className="ok">Correct. </b> : <b className="no">Not quite. </b>}
                {q.explanation}
              </p>
            )}
          </li>
        ))}
      </ol>
      <div className="qfoot">
        {checked
          ? <span className="score">{score} / {questions.length} correct</span>
          : <span className="boxnote">{answered} of {questions.length} answered</span>}
        <span style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="linkbtn" onClick={onClose}>Close quiz</button>
          {!checked && <button type="button" className="pri" disabled={answered < questions.length} onClick={check}>Check answers</button>}
        </span>
      </div>
    </section>
  );
}

function SummaryBox({ session, onClose }) {
  const s = session.summary;
  return (
    <section className="box sumbox" aria-label="Session summary">
      <div className="dhead">What you covered</div>
      <div style={{ paddingTop: 12 }}>
        {s.concepts.length ? (
          <dl className="concepts">
            {s.concepts.map((c, i) => <div key={i} style={{ display: 'contents' }}><dt>{c.name}</dt><dd>{c.explanation}</dd></div>)}
          </dl>
        ) : <p className="boxnote" style={{ padding: '0 14px' }}>No concepts yet. Talk with the tutor a bit more first.</p>}
        {s.at < session.messages.length && <p className="stale">The conversation has moved on since this summary. Summarize again to update it.</p>}
        <div className="sumcols">
          <div><h4>Still working on</h4>{s.still_unsure.length ? <ul>{s.still_unsure.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="boxnote">Nothing flagged. Nice work.</p>}</div>
          <div><h4>Next steps</h4>{s.next_steps.length ? <ul>{s.next_steps.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="boxnote">None suggested.</p>}</div>
        </div>
        <div className="qfoot"><span /><button type="button" className="linkbtn" onClick={onClose}>Close summary</button></div>
      </div>
    </section>
  );
}

// Shrink the title font until it fits on one line, like the kit tracker does.
function useFitText(ref, value, max = 44, min = 20) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      let size = Math.round(Math.min(max, Math.max(30, window.innerWidth * 0.04)));
      el.style.fontSize = size + 'px';
      while (size > min && el.scrollWidth > el.clientWidth + 1) { size -= 1; el.style.fontSize = size + 'px'; }
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ref, value, max, min]);
}

export default function SessionCard({ session, courseNames, update, onDelete }) {
  const titleRef = useRef(null);
  useFitText(titleRef, session.title);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const canStudy = session.messages.some(m => m.role === 'assistant');

  async function run(kind) {
    setBusy(kind); setErr('');
    try {
      if (kind === 'quiz') {
        const r = await makeQuiz(session.course, session.messages);
        update(s => ({ ...s, quiz: { questions: r.questions, picks: r.questions.map(() => null), checked: false } }));
      } else {
        const r = await makeSummary(session.course, session.messages);
        update(s => ({ ...s, summary: { ...r, at: s.messages.length } }));
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy('');
    }
  }

  const best = session.quizzes.length ? Math.max(...session.quizzes.map(q => Math.round((100 * q.score) / q.total))) : null;
  const options = courseNames.includes(session.course) ? courseNames : [session.course, ...courseNames];

  return (
    <div className="card" style={{ '--g': courseColor(session.course, courseNames) }}>
      <div className="head">
        <select className="coursetag" aria-label="Course" value={session.course} onChange={e => update(s => ({ ...s, course: e.target.value }))}>
          {options.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="title">
          <input ref={titleRef} className="h2in" value={session.title} placeholder="New study session" aria-label="Session title"
            onChange={e => update(s => ({ ...s, title: e.target.value }))} />
          <span className="when">Started {fmtDate(session.created)}</span>
        </div>
      </div>

      <Chat session={session} update={update} />

      <div className="sidecol">
        <section className="box" aria-label="Study tools">
          <div className="dhead">Study tools</div>
          <div className="tools">
            <button type="button" className="pri" disabled={!canStudy || !!busy} onClick={() => run('quiz')}>
              {busy === 'quiz' ? 'Writing your quiz…' : 'Quiz me on this'}
            </button>
            <button type="button" disabled={!canStudy || !!busy} onClick={() => run('summary')}>
              {busy === 'summary' ? 'Summarizing…' : 'Summarize what I learned'}
            </button>
          </div>
          {!canStudy && <p className="boxnote" style={{ padding: '0 14px 12px' }}>Chat with the tutor first, then quiz yourself on it.</p>}
          {err && <p className="boxnote danger" role="alert" style={{ padding: '0 14px 12px' }}>{err}</p>}
        </section>

        <section className="box" aria-label="Progress">
          <div className="dhead">Progress</div>
          <div className="stats">
            <div><b>{session.quizzes.length}</b><span>{session.quizzes.length === 1 ? 'quiz' : 'quizzes'} taken</span></div>
            <div><b>{best === null ? '–' : best + '%'}</b><span>best score</span></div>
          </div>
        </section>

        <section className="box" aria-label="Sources used">
          <div className="dhead">Sources used</div>
          {session.sources.length ? (
            <ul className="srcs">
              {session.sources.map((s, i) => (
                <li key={i}>
                  <b>{s.source}</b>
                  <details><summary>Part {s.part} · match {s.score}</summary><p>{s.text}…</p></details>
                </li>
              ))}
            </ul>
          ) : (
            <p className="boxnote" style={{ padding: '10px 14px' }}>
              {session.course === GENERAL ? 'General sessions use the tutor\'s own knowledge. Pick a course to use its notes.' : 'Course notes the tutor used for its last reply show up here.'}
            </p>
          )}
        </section>
      </div>

      {session.quiz && <QuizBox session={session} update={update} onClose={() => update(s => ({ ...s, quiz: null }))} />}
      {session.summary && <SummaryBox session={session} onClose={() => update(s => ({ ...s, summary: null }))} />}

      <div className="cardfoot"><button type="button" className="linkbtn danger" onClick={onDelete}>Delete this session</button></div>
    </div>
  );
}
