// Tiny formatter for tutor replies: paragraphs, ``` code blocks, `inline code`, **bold**.
// Builds React elements (no innerHTML), so model output can't inject markup.
function inline(text, key) {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g);
  return parts.map((p, i) => {
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={`${key}-${i}`}>{p.slice(1, -1)}</code>;
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={`${key}-${i}`}>{p.slice(2, -2)}</strong>;
    return p;
  });
}

export default function Rich({ text }) {
  const blocks = text.split(/```[\w+-]*\n?([\s\S]*?)```/g);
  const out = [];
  blocks.forEach((b, i) => {
    if (i % 2 === 1) {
      out.push(<pre key={i}><code>{b.replace(/\n$/, '')}</code></pre>);
      return;
    }
    b.split(/\n{2,}/).map(s => s.trim()).filter(Boolean).forEach((para, j) => {
      const lines = para.split('\n');
      out.push(
        <p key={`${i}-${j}`}>
          {lines.map((ln, k) => (
            <span key={k}>{k > 0 && <br />}{inline(ln, `${i}-${j}-${k}`)}</span>
          ))}
        </p>
      );
    });
  });
  return <>{out}</>;
}
