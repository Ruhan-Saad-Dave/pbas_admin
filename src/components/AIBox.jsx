import { useState, useRef, useEffect } from 'react';
import { C } from '../constants/colors';
import { I } from './icons';
import { useAI } from '../hooks/useAI';
import { api } from '../api/client';

export default function AIBox() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('chat'); // 'chat' | 'faq'
  const [input, setInput] = useState('');
  const [voiceUsed, setVoiceUsed] = useState(false);
  const [listening, setListening] = useState(false);
  const [llmStatus, setLlmStatus] = useState(null);
  const { messages, quickHelp, loading, error, ask, clear, loadSession } = useAI();
  const bottomRef = useRef(null);
  const recRef = useRef(null);

  const SpeechRec = typeof window !== 'undefined'
    ? (window.SpeechRecognition || window.webkitSpeechRecognition || null)
    : null;

  const llmAvailable = Boolean(llmStatus?.available);

  useEffect(() => {
    let active = true;
    const check = () => {
      api.supportChat.status(true)
        .then((res) => { if (active) setLlmStatus(res); })
        .catch(() => { if (active) setLlmStatus({ available: false, reason: 'AI features are not available right now.' }); });
    };
    check();
    const poll = setInterval(check, 45000);
    return () => { active = false; clearInterval(poll); };
  }, []);

  useEffect(() => {
    if (open) loadSession();
  }, [open, loadSession]);

  useEffect(() => {
    if (open && tab === 'chat') bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open, tab]);

  function toggleVoice() {
    if (!SpeechRec || !llmAvailable || loading) return;
    if (listening) {
      try { recRef.current?.stop(); } catch {}
      setListening(false);
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.onresult = (evt) => {
        const text = evt?.results?.[0]?.[0]?.transcript?.trim();
        if (text) {
          setInput(prev => (prev ? `${prev} ${text}` : text));
          setVoiceUsed(true);
        }
      };
      recRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    if (!llmAvailable || !input.trim() || loading) return;
    ask(input.trim(), { voiceUsed });
    setInput('');
    setVoiceUsed(false);
  }

  return (
    <>
      {/* Floating trigger */}
      <button
        onClick={() => setOpen(o => !o)}
        title={llmAvailable ? 'Open Admin AI Assistant' : 'Admin Quick Help (AI offline)'}
        style={{
          position: 'fixed', bottom: 24, right: 24, width: 44, height: 44, borderRadius: '50%',
          background: llmAvailable ? 'linear-gradient(135deg,#3b82f6,#818cf8)' : 'rgba(100,116,139,0.72)',
          border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: llmAvailable ? '0 8px 24px rgba(59,130,246,.4)' : '0 4px 12px rgba(0,0,0,.25)',
          zIndex: 1000,
        }}
      >
        <I.ai size={18} stroke="#fff" />
      </button>

      {/* Panel */}
      {open && (
        <div style={{ position: 'fixed', bottom: 80, right: 24, width: 370, maxHeight: 520, background: C.surf, border: '1px solid var(--c-border)', borderRadius: 16, display: 'flex', flexDirection: 'column', zIndex: 999, boxShadow: '0 24px 64px var(--c-stat-shadow)', overflow: 'hidden' }}>
          {/* Header */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--c-divider)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>Admin Support Assistant</div>
                <div style={{ fontSize: 10, color: llmAvailable ? C.muted : '#fbbf24', marginTop: 1 }}>
                  {llmAvailable ? 'Scoped to PBAS Admin Panel (persistent PII-scrubbed chat)' : 'AI features are not available right now.'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {tab === 'chat' && messages.length > 0 && (
                  <button onClick={clear} title="Permanently clear saved chat history" style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted, fontSize: 11, padding: '3px 8px' }}>Clear</button>
                )}
                <button onClick={() => setOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.muted }}><I.x size={14} /></button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
              <button
                type="button"
                onClick={() => setTab('chat')}
                style={{ fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', background: tab === 'chat' ? '#3b82f6' : 'var(--c-soft-bg)', color: tab === 'chat' ? '#fff' : C.text }}
              >
                AI Chat
              </button>
              <button
                type="button"
                onClick={() => setTab('faq')}
                style={{ fontSize: 11, fontWeight: 600, padding: '4px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', background: tab === 'faq' ? '#3b82f6' : 'var(--c-soft-bg)', color: tab === 'faq' ? '#fff' : C.text }}
              >
                Quick-Help FAQ
              </button>
            </div>
          </div>

          {tab === 'faq' ? (
            <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(quickHelp?.faqs || []).map((f, idx) => (
                <div key={idx} style={{ padding: '9px 11px', borderRadius: 10, background: 'var(--c-soft-bg)', border: '1px solid var(--c-border)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{f.question}</div>
                  <div style={{ fontSize: 11.5, color: C.muted, marginTop: 4, lineHeight: 1.45 }}>{f.answer}</div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Messages */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                {!llmAvailable ? (
                  <div style={{
                    textAlign: 'center', padding: '16px 12px', borderRadius: 10,
                    background: 'rgba(245,158,11,0.10)', border: '1px solid rgba(245,158,11,0.28)',
                    color: '#fcd34d', fontSize: 12, lineHeight: 1.5,
                  }}>
                    AI features are not available right now. Meanwhile, check the{' '}
                    <button type="button" onClick={() => setTab('faq')} style={{ background: 'none', border: 'none', color: '#60a5fa', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontWeight: 600 }}>
                      Quick-Help FAQ tab
                    </button>.
                  </div>
                ) : messages.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '20px 8px', color: C.muted, fontSize: 12, lineHeight: 1.5 }}>
                    Ask about Dynamic Form Builder, appraisal cycles, role assignments, maintenance alerts, or Analytics access policies.
                  </div>
                ) : null}
                {messages.map((m, i) => (
                  <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '86%', padding: '8px 12px', borderRadius: m.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px', background: m.role === 'user' ? 'linear-gradient(135deg,#3b82f6,#2563eb)' : 'var(--c-soft-bg)', fontSize: 12, color: m.role === 'user' ? '#fff' : C.text, lineHeight: 1.5 }}>
                    <div>{m.content}</div>
                    {Array.isArray(m.guidance_points) && m.guidance_points.length > 0 && (
                      <ul style={{ margin: '5px 0 0 15px', padding: 0, fontSize: 11, opacity: 0.9 }}>
                        {m.guidance_points.map((pt, pi) => <li key={pi}>{pt}</li>)}
                      </ul>
                    )}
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
              <form onSubmit={submit} style={{ padding: '10px 12px', borderTop: '1px solid var(--c-divider)', display: 'flex', gap: 6 }}>
                {SpeechRec && (
                  <button
                    type="button"
                    disabled={!llmAvailable || loading}
                    onClick={toggleVoice}
                    title={listening ? 'Stop voice input' : 'Speak your question'}
                    style={{
                      padding: '0 10px', borderRadius: 8, border: listening ? '1px solid #ef4444' : '1px solid var(--c-input-border)',
                      background: listening ? 'rgba(239,68,68,0.16)' : 'var(--c-input-bg)', color: listening ? '#f87171' : C.text,
                      cursor: llmAvailable ? 'pointer' : 'not-allowed', opacity: llmAvailable ? 1 : 0.5, fontSize: 13,
                    }}
                  >
                    {listening ? '⏹' : '🎤'}
                  </button>
                )}
                <input
                  value={input}
                  disabled={!llmAvailable}
                  onChange={e => setInput(e.target.value)}
                  placeholder={llmAvailable ? (listening ? 'Listening…' : 'Ask a question…') : 'AI features unavailable'}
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
                  disabled={loading || !llmAvailable || !input.trim()}
                  style={{
                    padding: '0 12px', borderRadius: 8, border: 'none',
                    background: llmAvailable && input.trim() ? '#3b82f6' : 'rgba(100,116,139,0.4)',
                    color: '#fff', fontSize: 12, fontWeight: 600,
                    cursor: llmAvailable && input.trim() ? 'pointer' : 'not-allowed',
                  }}
                >
                  Send
                </button>
              </form>
              <div style={{ fontSize: 9.8, color: C.muted, textAlign: 'center', padding: '0 12px 8px', lineHeight: 1.35 }}>
                AI responses may not always be accurate. Please verify important details or contact the System Administrator if you have doubts.
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
