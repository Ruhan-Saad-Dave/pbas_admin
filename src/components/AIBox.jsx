import { useState, useRef, useEffect } from 'react';
import { C } from '../constants/colors';
import { I } from './icons';
import { useAI } from '../hooks/useAI';
import { api } from '../api/client';

export default function AIBox() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [llmStatus, setLlmStatus] = useState(null);
  const { messages, loading, error, ask, clear } = useAI();
  const bottomRef = useRef(null);

  const llmAvailable = Boolean(llmStatus?.available);

  useEffect(() => {
    let active = true;
    const check = () => {
      api.llm.status(true)
        .then((res) => { if (active) setLlmStatus(res); })
        .catch(() => { if (active) setLlmStatus({ available: false, reason: 'AI features are not available right now.' }); });
    };
    check();
    const poll = setInterval(check, 45000);
    return () => { active = false; clearInterval(poll); };
  }, []);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  function submit(e) {
    e.preventDefault();
    if (!llmAvailable || !input.trim() || loading) return;
    ask(input.trim());
    setInput('');
  }

  return (
    <>
      {/* Floating trigger */}
      <button
        onClick={() => setOpen(o => !o)}
        title={llmAvailable ? 'Open AI Assistant' : 'AI features are not available right now.'}
        style={{
          position: 'fixed', bottom: 24, right: 24, width: 44, height: 44, borderRadius: '50%',
          background: llmAvailable ? 'linear-gradient(135deg,#3b82f6,#818cf8)' : 'rgba(100,116,139,0.55)',
          border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: llmAvailable ? '0 8px 24px rgba(59,130,246,.4)' : '0 4px 12px rgba(0,0,0,.25)',
          opacity: llmAvailable ? 1 : 0.72, zIndex: 1000,
        }}
      >
        <I.ai size={18} stroke="#fff" />
      </button>

      {/* Panel */}
      {open && (
        <div style={{ position: 'fixed', bottom: 80, right: 24, width: 340, maxHeight: 480, background: C.surf, border: '1px solid var(--c-border)', borderRadius: 16, display: 'flex', flexDirection: 'column', zIndex: 999, boxShadow: '0 24px 64px var(--c-stat-shadow)', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--c-divider)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>AI Assistant</div>
              <div style={{ fontSize: 10, color: llmAvailable ? C.muted : '#fbbf24', marginTop: 1 }}>
                {llmAvailable ? 'Ask anything about the dashboard' : 'AI features are not available right now.'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button onClick={clear} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, fontSize: 11, padding: '3px 8px' }}>Clear</button>
              <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}><I.x size={14} /></button>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {!llmAvailable ? (
              <div style={{
                textAlign: 'center', padding: '18px 12px', borderRadius: 10,
                background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.28)',
                color: '#fcd34d', fontSize: 12, lineHeight: 1.5,
              }}>
                AI features are not available right now. This assistant will become available automatically once the Local LLM server is online.
              </div>
            ) : messages.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: C.muted, fontSize: 12 }}>
                Ask about submission rates, pending faculty, or system status.
              </div>
            ) : null}
            {messages.map((m, i) => (
              <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%', padding: '8px 12px', borderRadius: m.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px', background: m.role === 'user' ? 'linear-gradient(135deg,#3b82f6,#2563eb)' : 'var(--c-soft-bg)', fontSize: 12, color: m.role === 'user' ? '#fff' : C.text, lineHeight: 1.5 }}>
                {m.content}
              </div>
            ))}
            {loading && (
              <div style={{ alignSelf: 'flex-start', padding: '8px 12px', borderRadius: '12px 12px 12px 4px', background: 'var(--c-soft-bg)', fontSize: 12, color: C.muted }}>
                Thinking…
              </div>
            )}
            {error && <div style={{ fontSize: 11, color: C.red, textAlign: 'center' }}>{error}</div>}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={submit} style={{ padding: '10px 12px', borderTop: '1px solid var(--c-divider)', display: 'flex', gap: 8 }}>
            <input
              value={input}
              disabled={!llmAvailable}
              onChange={e => setInput(e.target.value)}
              placeholder={llmAvailable ? 'Ask a question…' : 'AI features unavailable'}
              className="ifield"
              style={{
                flex: 1, padding: '8px 12px', borderRadius: 8,
                border: '1px solid var(--c-input-border)', background: 'var(--c-input-bg)',
                fontSize: 12, color: C.text, fontFamily: 'inherit',
                opacity: llmAvailable ? 1 : 0.55, cursor: llmAvailable ? 'text' : 'not-allowed',
              }}
            />
            <button
              type="submit"
              disabled={loading || !llmAvailable}
              style={{
                padding: '8px 12px',
                background: llmAvailable ? 'linear-gradient(135deg,#3b82f6,#2563eb)' : 'rgba(148,163,184,0.22)',
                border: 'none', borderRadius: 8,
                cursor: (loading || !llmAvailable) ? 'not-allowed' : 'pointer',
                color: '#fff', display: 'flex', alignItems: 'center',
                opacity: (loading || !llmAvailable) ? 0.5 : 1,
              }}
            >
              <I.send size={13} stroke="#fff" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
