import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, getSavedByokSession, saveByokSession } from '../api/client';
import { C } from '../constants/colors';
import { I } from './icons';
import Badge from './Badge';
import { blankDraft, selfScoreColumn } from '../utils/dynamicFormRegistry';

const SAMPLE_PROMPTS = [
  {
    label: 'School of Law (Interactive)',
    prompt: 'Create an appraisal form for School of Law',
  },
  {
    label: 'Design Studio Rubric (150 marks)',
    prompt:
      'Create a form for School of Design with Studio Teaching & Critiques (50 marks), Exhibitions & Industry Design Projects (50 marks), Workshops & Competitions Mentored (30 marks), and Institutional Service (20 marks).',
  },
  {
    label: 'Add AI/Patent Section',
    prompt:
      'Add a new section for AI Innovation & Patent Filings (30 marks) and Industry Consultancy Projects (25 marks).',
  },
];

const DEFAULT_ERROR_MSG =
  'Something went wrong while processing your AI request. Please try again or contact the administrator.';

/**
 * Convert validated backend AI draft into DynamicFormPage's exact `draft` state shape,
 * ensuring every table ends with the locked `Faculty Score` column with `maxMarks` pre-set.
 */
export function convertAiDraftToBuilderForm(aiDraft, baseExisting = null) {
  const base = baseExisting ? { ...baseExisting } : blankDraft();
  const ts = Date.now().toString(36);
  const parts = [];
  const partGuidelines = {};
  const sections = [];

  (aiDraft.parts || []).forEach((part, pIdx) => {
    const partName = part.name || `Part ${pIdx + 1}`;
    parts.push(partName);
    if (part.guideline) partGuidelines[partName] = part.guideline;

    (part.tables || []).forEach((tbl, tIdx) => {
      const maxMarks = Math.max(1, Number(tbl.max_marks || 20));
      const cols = (tbl.columns || []).map((col) => ({
        name: col.name || 'Field',
        type: col.type || 'text',
        maxMarks: null,
        options:
          Array.isArray(col.options) && col.options.length
            ? col.options
            : col.type === 'dropdown' || col.type === 'conditionalText'
              ? ['Option 1', 'Other']
              : [],
        triggerValue: col.type === 'conditionalText' ? 'Other' : '',
        extraLabel: col.type === 'conditionalText' ? 'Please specify' : '',
      }));
      cols.push({ ...selfScoreColumn(), maxMarks });

      sections.push({
        id: `s_ai_${ts}_${pIdx}_${tIdx}`,
        title: tbl.label || `Section ${tIdx + 1}`,
        part: partName,
        isCore: false,
        active: true,
        fields: [
          {
            id: `f_ai_${ts}_${pIdx}_${tIdx}`,
            label: tbl.label || `Table ${tIdx + 1}`,
            type: 'table',
            required: false,
            options: [],
            triggerValue: '',
            extraLabel: '',
            columns: cols,
            autoSerial: true,
            maxMarks,
          },
        ],
      });
    });
  });

  return {
    ...base,
    key: baseExisting?.key || '',
    backendManaged: Boolean(baseExisting?.backendManaged),
    backendFamily: baseExisting?.backendFamily || '',
    published: Boolean(baseExisting?.published),
    label: aiDraft.form_name || base.label || 'AI Drafted Form',
    desc: aiDraft.description || base.desc || '',
    color: aiDraft.color || base.color || '#22d3ee',
    iconName: aiDraft.icon_name || base.iconName || 'layers',
    parts: parts.length ? parts : ['Part A: Core'],
    partGuidelines,
    sections,
  };
}

export default function AiFormDraftModal({ open, currentDraft, onClose, onApplyDraft }) {
  const [llmStatus, setLlmStatus] = useState(null);
  const [mode, setMode] = useState('new'); // 'new' | 'modify'
  const [formName, setFormName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [file, setFile] = useState(null);
  const [rubricContextText, setRubricContextText] = useState('');
  const [rubricFileName, setRubricFileName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Multi-turn Co-Pilot conversation state (synced per-user across devices)
  const [messages, setMessages] = useState([]); // [{ role: 'user'|'assistant', content, status, questions }]
  const [latestResult, setLatestResult] = useState(null);
  const [savedSessions, setSavedSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState('');
  const [loadingSession, setLoadingSession] = useState(false);

  // Ephemeral session-only BYOK state (stored ONLY in sessionStorage, never DB)
  const [byokOpen, setByokOpen] = useState(false);
  const [byokProvider, setByokProvider] = useState('gemini');
  const [byokModel, setByokModel] = useState('');
  const [byokKey, setByokKey] = useState('');
  const [byokVerified, setByokVerified] = useState(false);
  const [byokChecking, setByokChecking] = useState(false);
  const [byokMsg, setByokMsg] = useState('');

  const chatEndRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setMode(currentDraft ? 'modify' : 'new');
    setFormName(currentDraft?.label || '');
    const saved = getSavedByokSession();
    if (saved) {
      setByokProvider(saved.provider || 'gemini');
      setByokModel(saved.model || '');
      setByokKey(saved.apiKey || '');
      setByokVerified(Boolean(saved.verified));
    }
    api.llm
      .status(true)
      .then((res) => {
        setLlmStatus(res);
        if (!res?.available && res?.byok_allowed && !saved?.apiKey) {
          setByokOpen(true);
        }
      })
      .catch(() =>
        setLlmStatus({
          available: false,
          byok_allowed: false,
          reason: 'AI features are not available right now.',
        }),
      );
    // Load this admin's private cross-device saved sessions & auto-resume latest if modal is empty
    api.llm
      .listSessions()
      .then((res) => {
        const list = Array.isArray(res?.sessions) ? res.sessions : [];
        setSavedSessions(list);
        if (list.length > 0 && messages.length === 0 && !activeSessionId) {
          handleSelectSession(list[0].id);
        }
      })
      .catch(() => {});
  }, [open, currentDraft]);

  useEffect(() => {
    if (open) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  if (!open) return null;

  const serverOnline = Boolean(llmStatus?.available);
  const byokAllowed = Boolean(llmStatus?.byok_allowed);
  const byokReady = !serverOnline && byokAllowed && Boolean(byokKey.trim());
  const aiReady = serverOnline || byokReady;
  const userTurnCount = messages.filter((m) => m.role === 'user').length;
  const maxTurnsReached = userTurnCount >= 10;

  async function handleVerifyByok(e) {
    e.preventDefault();
    setByokMsg('');
    if (!byokKey.trim()) {
      setByokMsg('Enter an API key first.');
      return;
    }
    setByokChecking(true);
    try {
      const res = await api.llm.verifyByok({
        provider: byokProvider,
        apiKey: byokKey.trim(),
        model: byokModel.trim(),
      });
      setByokVerified(Boolean(res?.valid));
      setByokMsg(res?.message || (res?.valid ? 'Connected!' : 'API key rejected.'));
      if (res?.valid) {
        saveByokSession({
          provider: byokProvider,
          apiKey: byokKey.trim(),
          model: byokModel.trim(),
          verified: true,
        });
        setByokOpen(false);
      }
    } catch (err) {
      setByokVerified(false);
      setByokMsg(err.message || DEFAULT_ERROR_MSG);
    } finally {
      setByokChecking(false);
    }
  }

  function handleClearByok() {
    setByokKey('');
    setByokModel('');
    setByokVerified(false);
    setByokMsg('');
    saveByokSession(null);
  }

  async function refreshSessionsList() {
    try {
      const res = await api.llm.listSessions();
      setSavedSessions(Array.isArray(res?.sessions) ? res.sessions : []);
    } catch {}
  }

  async function handleSelectSession(sessionId) {
    if (!sessionId) {
      handleResetConversation();
      return;
    }
    setLoadingSession(true);
    setError('');
    try {
      const data = await api.llm.getSession(sessionId);
      setActiveSessionId(data.id || sessionId);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setLatestResult(data.latest_result || null);
      if (data.form_name) setFormName(data.form_name);
      if (data.mode) setMode(data.mode);
      setRubricFileName(data.rubric_file_name || '');
      setRubricContextText(data.rubric_context_text || '');
      setFile(null);
      setPrompt('');
    } catch (err) {
      setError(err.message || DEFAULT_ERROR_MSG);
    } finally {
      setLoadingSession(false);
    }
  }

  async function handleDeleteActiveSession() {
    if (!activeSessionId) return;
    setError('');
    try {
      await api.llm.deleteSession(activeSessionId);
      handleResetConversation();
      await refreshSessionsList();
    } catch (err) {
      setError(err.message || DEFAULT_ERROR_MSG);
    }
  }

  function handleResetConversation() {
    setActiveSessionId('');
    setMessages([]);
    setLatestResult(null);
    setPrompt('');
    setFile(null);
    setRubricContextText('');
    setRubricFileName('');
    setError('');
  }

  async function sendTurn({ forceGenerate = false } = {}) {
    setError('');
    if (!aiReady) {
      setError('AI features are not available right now.');
      return;
    }
    if (maxTurnsReached) {
      setError('This conversation reached the 10-turn limit. Click "Start New Chat" to continue.');
      return;
    }
    const trimmed = prompt.trim();
    if (!trimmed && !file && !forceGenerate) {
      setError('Enter a message describing your form changes or upload a rubric document.');
      return;
    }
    const outgoingText = trimmed || (forceGenerate ? 'Generate the complete form draft now based on our discussion.' : `Uploaded rubric: ${file?.name}`);
    const historyPayload = messages.map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: 'user', content: outgoingText }]);
    setPrompt('');
    setLoading(true);
    try {
      const res = await api.llm.draftForm({
        prompt: outgoingText,
        formName: formName.trim(),
        existingForm: mode === 'modify' && currentDraft ? currentDraft : null,
        file,
        conversationHistory: historyPayload,
        currentDraft: latestResult?.draft || null,
        rubricContextText,
        rubricFileName: file?.name || rubricFileName,
        sessionId: activeSessionId,
        mode,
        forceGenerate,
        byok: byokReady ? { provider: byokProvider, apiKey: byokKey.trim(), model: byokModel.trim() } : null,
      });

      if (file) {
        setRubricFileName(file.name);
        setFile(null);
      }
      if (res?.rubric_context_text) {
        setRubricContextText(res.rubric_context_text);
      }
      if (res?.session_id) {
        setActiveSessionId(res.session_id);
        refreshSessionsList();
      }

      setLatestResult((prev) => ({
        ...res,
        draft: res.draft || prev?.draft || null,
        overview: res.overview || prev?.overview || null,
      }));
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.assistant_message || 'Updated your appraisal form blueprint.',
          status: res.status || 'ready',
          questions: Array.isArray(res.clarifying_questions) ? res.clarifying_questions : [],
        },
      ]);
    } catch (err) {
      setError(err.message || DEFAULT_ERROR_MSG);
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!latestResult?.draft) return;
    const converted = convertAiDraftToBuilderForm(
      latestResult.draft,
      mode === 'modify' ? currentDraft : null,
    );
    onApplyDraft(converted, latestResult);
    onClose();
  }

  const inputStyle = {
    width: '100%',
    padding: '8px 11px',
    borderRadius: 8,
    fontSize: 12.5,
    color: C.text,
    background: 'var(--c-input-bg, rgba(255,255,255,.04))',
    border: '1px solid var(--c-border, rgba(255,255,255,.12))',
    outline: 'none',
    boxSizing: 'border-box',
  };

  const providers = llmStatus?.byok_providers || [
    { key: 'gemini', label: 'Google Gemini', default_model: 'gemini-2.5-flash' },
    { key: 'openai', label: 'OpenAI', default_model: 'gpt-4o-mini' },
    { key: 'groq', label: 'Groq', default_model: 'llama-3.3-70b-versatile' },
    { key: 'openrouter', label: 'OpenRouter', default_model: 'qwen/qwen-2.5-14b-instruct' },
  ];
  const activeDraft = latestResult?.draft || null;
  const activeOverview = latestResult?.overview || null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Dynamic Form Co-Pilot"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1200,
        background: 'rgba(2, 6, 23, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1080,
          maxHeight: '92vh',
          overflow: 'hidden',
          borderRadius: 16,
          background: 'var(--c-card, #0f172a)',
          border: '1px solid var(--c-border, rgba(255,255,255,.12))',
          boxShadow: '0 24px 80px rgba(0,0,0,0.65)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--c-divider, rgba(255,255,255,.08))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, color: '#a78bfa' }}>
                Conversational AI Form Co-Pilot · Human-in-the-Loop
              </span>
              {llmStatus && (
                <Badge color={serverOnline ? 'green' : byokReady ? 'blue' : 'yellow'}>
                  {serverOnline
                    ? llmStatus.mode_label || 'Local LLM Online'
                    : byokReady
                      ? `BYOK Session (${byokProvider}${byokVerified ? ' ✓' : ''})`
                      : 'Local LLM Offline'}
                </Badge>
              )}
              <span style={{ fontSize: 10.5, color: C.muted }}>Turn {userTurnCount}/10</span>
            </div>
            <h2 style={{ fontSize: 16.5, fontWeight: 800, color: C.text, margin: '3px 0 0' }}>
              Clarify, Preview & Refine Your Dynamic Appraisal Form
            </h2>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {savedSessions.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <select
                  aria-label="Resume saved Co-Pilot chat"
                  value={activeSessionId}
                  disabled={loadingSession}
                  onChange={(e) => handleSelectSession(e.target.value)}
                  style={{
                    maxWidth: 220,
                    padding: '5px 9px',
                    borderRadius: 8,
                    fontSize: 11.5,
                    background: 'rgba(15,23,42,0.75)',
                    border: '1px solid rgba(167,139,250,0.38)',
                    color: C.text,
                    outline: 'none',
                  }}
                >
                  <option value="">+ New Chat ({savedSessions.length} synced)</option>
                  {savedSessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      ☁ {s.title.length > 32 ? `${s.title.slice(0, 32)}…` : s.title} ({s.turn_count}t)
                    </option>
                  ))}
                </select>
                {activeSessionId && (
                  <button
                    type="button"
                    title="Delete this saved chat"
                    onClick={handleDeleteActiveSession}
                    style={{
                      padding: '5px 8px',
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 700,
                      background: 'rgba(239,68,68,0.12)',
                      border: '1px solid rgba(239,68,68,0.35)',
                      color: '#fca5a5',
                      cursor: 'pointer',
                    }}
                  >
                    🗑
                  </button>
                )}
              </div>
            )}
            {!serverOnline && byokAllowed && (
              <button
                type="button"
                onClick={() => setByokOpen((v) => !v)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 8,
                  fontSize: 11.5,
                  fontWeight: 700,
                  background: byokReady ? 'rgba(59,130,246,0.18)' : 'rgba(245,158,11,0.16)',
                  border: `1px solid ${byokReady ? 'rgba(59,130,246,0.45)' : 'rgba(245,158,11,0.4)'}`,
                  color: byokReady ? '#93c5fd' : '#fcd34d',
                  cursor: 'pointer',
                }}
              >
                {byokReady ? '🔑 BYOK Key Active' : '🔑 Use Your Own API Key'}
              </button>
            )}
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleResetConversation}
                style={{
                  padding: '6px 11px',
                  borderRadius: 8,
                  fontSize: 11.5,
                  fontWeight: 600,
                  background: 'rgba(255,255,255,.05)',
                  border: '1px solid rgba(255,255,255,.12)',
                  color: C.subtle,
                  cursor: 'pointer',
                }}
              >
                ↻ Start New Chat
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                background: 'rgba(255,255,255,.06)',
                border: '1px solid rgba(255,255,255,.12)',
                color: C.subtle,
                cursor: 'pointer',
              }}
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Offline / Ephemeral BYOK Panel */}
        {!serverOnline && !byokAllowed && (
          <div
            style={{
              margin: '12px 20px 0',
              padding: '10px 13px',
              borderRadius: 9,
              fontSize: 12,
              fontWeight: 600,
              color: '#fcd34d',
              background: 'rgba(245,158,11,0.12)',
              border: '1px solid rgba(245,158,11,0.32)',
            }}
          >
            AI features are not available right now. This tool will unlock automatically once the Local LLM server is online.
          </div>
        )}

        {!serverOnline && byokAllowed && byokOpen && (
          <form
            onSubmit={handleVerifyByok}
            style={{
              margin: '12px 20px 0',
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(59,130,246,0.08)',
              border: '1px solid rgba(59,130,246,0.3)',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
            }}
          >
            <div style={{ fontSize: 11.5, color: '#bfdbfe', lineHeight: 1.45 }}>
              <strong>Zero-Persistence BYOK Mode:</strong> The college Local LLM is currently offline. Enter your own API key to use the AI Co-Pilot now. Your key is stored <strong>only in this browser tab (sessionStorage)</strong>, is never saved to the PBAS database or logs, and zero faculty PII is sent externally.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.6fr 1fr auto', gap: 8, alignItems: 'end' }}>
              <label style={{ fontSize: 11, color: C.subtle, display: 'flex', flexDirection: 'column', gap: 4 }}>
                Provider (Allowlisted)
                <select
                  value={byokProvider}
                  onChange={(e) => {
                    setByokProvider(e.target.value);
                    setByokVerified(false);
                  }}
                  style={inputStyle}
                >
                  {providers.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label style={{ fontSize: 11, color: C.subtle, display: 'flex', flexDirection: 'column', gap: 4 }}>
                API Key (Never stored on server)
                <input
                  type="password"
                  autoComplete="off"
                  value={byokKey}
                  onChange={(e) => {
                    setByokKey(e.target.value);
                    setByokVerified(false);
                    saveByokSession({ provider: byokProvider, apiKey: e.target.value.trim(), model: byokModel.trim(), verified: false });
                  }}
                  placeholder="Paste your provider API key..."
                  style={inputStyle}
                />
              </label>
              <label style={{ fontSize: 11, color: C.subtle, display: 'flex', flexDirection: 'column', gap: 4 }}>
                Model (Optional)
                <input
                  type="text"
                  value={byokModel}
                  onChange={(e) => setByokModel(e.target.value)}
                  placeholder={providers.find((p) => p.key === byokProvider)?.default_model || 'default'}
                  style={inputStyle}
                />
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="submit"
                  disabled={byokChecking || !byokKey.trim()}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 8,
                    border: 'none',
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #3b82f6, #06b6d4)',
                    color: '#fff',
                    cursor: byokChecking || !byokKey.trim() ? 'not-allowed' : 'pointer',
                  }}
                >
                  {byokChecking ? 'Verifying…' : 'Verify Key'}
                </button>
                {byokKey && (
                  <button
                    type="button"
                    onClick={handleClearByok}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      fontSize: 11.5,
                      fontWeight: 600,
                      background: 'rgba(239,68,68,0.14)',
                      border: '1px solid rgba(239,68,68,0.35)',
                      color: '#fca5a5',
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
            {byokMsg && (
              <div style={{ fontSize: 11.5, fontWeight: 600, color: byokVerified ? '#86efac' : '#fca5a5' }}>
                {byokMsg}
              </div>
            )}
          </form>
        )}

        {/* Main Split-Pane Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gridTemplateColumns: 'minmax(340px, 1.15fr) minmax(320px, 1fr)',
            gap: 0,
            overflow: 'hidden',
          }}
        >
          {/* LEFT PANE: Conversational Co-Pilot */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              borderRight: '1px solid var(--c-divider, rgba(255,255,255,.08))',
              minHeight: 0,
              padding: '14px 18px',
              gap: 10,
              opacity: aiReady ? 1 : 0.55,
            }}
          >
            {/* Mode & Optional Metadata Row */}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {currentDraft && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('new');
                      setFormName('');
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 7,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: mode === 'new' ? 'rgba(167,139,250,0.2)' : 'rgba(255,255,255,.04)',
                      border: `1px solid ${mode === 'new' ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,.1)'}`,
                      color: mode === 'new' ? '#c4b5fd' : C.muted,
                    }}
                  >
                    New Form
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('modify');
                      setFormName(currentDraft.label || '');
                    }}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 7,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: mode === 'modify' ? 'rgba(167,139,250,0.2)' : 'rgba(255,255,255,.04)',
                      border: `1px solid ${mode === 'modify' ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,.1)'}`,
                      color: mode === 'modify' ? '#c4b5fd' : C.muted,
                    }}
                  >
                    Modify: {currentDraft.label || 'Current'}
                  </button>
                </>
              )}
              <input
                type="text"
                disabled={!aiReady}
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Preferred Form Name (optional)"
                style={{ ...inputStyle, flex: 1, minWidth: 160, padding: '6px 10px', fontSize: 12 }}
              />
            </div>

            {/* Chat Message Thread */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                padding: '6px 4px',
                minHeight: 210,
              }}
            >
              {messages.length === 0 ? (
                <div
                  style={{
                    padding: '16px 14px',
                    borderRadius: 10,
                    background: 'rgba(167,139,250,0.08)',
                    border: '1px solid rgba(167,139,250,0.22)',
                    fontSize: 12.5,
                    color: C.subtle,
                    lineHeight: 1.55,
                  }}
                >
                  <strong style={{ color: C.text }}>Start a conversation with the PBAS Form Co-Pilot.</strong>
                  <br />
                  Describe the school or rubric you need — I&apos;ll ask clarifying questions if anything is ambiguous, show a short overview of how the form will look, and refine it with you until you&apos;re ready to load it into the builder.
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '90%',
                      padding: '9px 12px',
                      borderRadius: m.role === 'user' ? '12px 12px 3px 12px' : '12px 12px 12px 3px',
                      background:
                        m.role === 'user'
                          ? 'linear-gradient(135deg, #6366f1, #3b82f6)'
                          : m.status === 'out_of_domain'
                            ? 'rgba(245,158,11,0.12)'
                            : 'rgba(255,255,255,0.05)',
                      border:
                        m.role === 'user'
                          ? 'none'
                          : `1px solid ${m.status === 'out_of_domain' ? 'rgba(245,158,11,0.35)' : 'rgba(255,255,255,0.1)'}`,
                      color: m.role === 'user' ? '#fff' : C.text,
                      fontSize: 12.5,
                      lineHeight: 1.5,
                    }}
                  >
                    <div>{m.content}</div>
                    {Array.isArray(m.questions) && m.questions.length > 0 && (
                      <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, color: '#c4b5fd', textTransform: 'uppercase' }}>
                          Clarifying Questions (click to answer):
                        </div>
                        {m.questions.map((q, qIdx) => (
                          <button
                            key={qIdx}
                            type="button"
                            disabled={!aiReady || loading}
                            onClick={() => setPrompt((prev) => (prev ? `${prev}\n${q} -> ` : `${q} -> `))}
                            style={{
                              textAlign: 'left',
                              padding: '5px 8px',
                              borderRadius: 7,
                              fontSize: 11.5,
                              background: 'rgba(167,139,250,0.14)',
                              border: '1px solid rgba(167,139,250,0.3)',
                              color: '#e9d5ff',
                              cursor: 'pointer',
                            }}
                          >
                            {qIdx + 1}. {q}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {loading && (
                <div style={{ alignSelf: 'flex-start', padding: '8px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.05)', fontSize: 12, color: C.muted }}>
                  Thinking & validating PBAS schema…
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Sample Starter Chips */}
            {messages.length === 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 10.5, color: C.muted, fontWeight: 600 }}>Try:</span>
                {SAMPLE_PROMPTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    disabled={!aiReady}
                    onClick={() => setPrompt(sp.prompt)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 600,
                      background: 'rgba(167,139,250,0.12)',
                      border: '1px solid rgba(167,139,250,0.3)',
                      color: '#c4b5fd',
                      cursor: aiReady ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            )}

            {/* Rubric Attachment Pill + File Input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <label
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: '#93c5fd',
                  padding: '5px 10px',
                  borderRadius: 7,
                  background: 'rgba(59,130,246,0.12)',
                  border: '1px solid rgba(59,130,246,0.3)',
                  cursor: aiReady ? 'pointer' : 'not-allowed',
                }}
              >
                📎 {file ? file.name : rubricFileName ? `Rubric loaded: ${rubricFileName}` : 'Attach PDF / DOCX / TXT Rubric'}
                <input
                  type="file"
                  disabled={!aiReady}
                  accept=".pdf,.docx,.txt,.md"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  style={{ display: 'none' }}
                />
              </label>
              {(file || rubricContextText) && (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setRubricContextText('');
                    setRubricFileName('');
                  }}
                  style={{ fontSize: 11, color: '#fca5a5', background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Remove rubric
                </button>
              )}
            </div>

            {error && (
              <div
                style={{
                  padding: '8px 11px',
                  borderRadius: 8,
                  fontSize: 12,
                  color: '#fca5a5',
                  background: 'rgba(239,68,68,.12)',
                  border: '1px solid rgba(239,68,68,.3)',
                }}
              >
                {error}
              </div>
            )}

            {/* Message Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendTurn({ forceGenerate: false });
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 7 }}
            >
              <textarea
                rows={2}
                maxLength={1500}
                disabled={!aiReady || loading || maxTurnsReached}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendTurn({ forceGenerate: false });
                  }
                }}
                placeholder={
                  aiReady
                    ? messages.length === 0
                      ? 'Describe the form you want (e.g., "Create an appraisal form for School of Law")…'
                      : 'Answer the questions or request refinements (e.g., "Make total 250 marks and add a Patents table")…'
                    : 'AI features are not available right now.'
                }
                style={{ ...inputStyle, resize: 'none' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 10.5, color: C.muted }}>
                  All AI usage is logged for security audit · Zero DB writes until you click Load
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {latestResult?.status === 'needs_clarification' && (
                    <button
                      type="button"
                      disabled={!aiReady || loading || maxTurnsReached}
                      onClick={() => sendTurn({ forceGenerate: true })}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 8,
                        fontSize: 11.5,
                        fontWeight: 700,
                        background: 'rgba(34,211,238,0.16)',
                        border: '1px solid rgba(34,211,238,0.4)',
                        color: '#67e8f9',
                        cursor: aiReady && !loading ? 'pointer' : 'not-allowed',
                      }}
                    >
                      Generate Final Draft Now
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!aiReady || loading || maxTurnsReached}
                    style={{
                      padding: '7px 15px',
                      borderRadius: 8,
                      border: 'none',
                      fontSize: 12,
                      fontWeight: 700,
                      background: aiReady ? 'linear-gradient(135deg, #8b5cf6, #06b6d4)' : 'rgba(148,163,184,0.22)',
                      color: '#fff',
                      cursor: aiReady && !loading ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {loading ? 'Working…' : messages.length === 0 ? 'Send →' : 'Refine →'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* RIGHT PANE: Short Blueprint Overview & Live Draft Structure */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              overflowY: 'auto',
              padding: '14px 18px',
              gap: 12,
              background: 'rgba(2,6,23,0.28)',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.8, color: '#22d3ee' }}>
              End-Product Blueprint & Draft Preview
            </div>

            {!activeOverview && !activeDraft ? (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: 24,
                  color: C.muted,
                  fontSize: 12.5,
                  border: '1px dashed rgba(255,255,255,0.12)',
                  borderRadius: 12,
                }}
              >
                Your proposed form overview, parts breakdown, and column preview will appear here as we chat.
              </div>
            ) : (
              <>
                {activeOverview && (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 11,
                      background: 'rgba(34,211,238,0.08)',
                      border: '1px solid rgba(34,211,238,0.32)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{activeOverview.headline}</div>
                      <Badge color={latestResult?.status === 'ready' ? 'green' : 'yellow'}>
                        {latestResult?.status === 'ready' ? 'Ready to Load' : 'Blueprint (Refining)'}
                      </Badge>
                    </div>
                    {activeOverview.summary && (
                      <div style={{ fontSize: 12, color: C.subtle, marginTop: 4 }}>{activeOverview.summary}</div>
                    )}
                    {Array.isArray(activeOverview.highlights) && activeOverview.highlights.length > 0 && (
                      <ul style={{ margin: '8px 0 0', paddingLeft: 16, fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.55 }}>
                        {activeOverview.highlights.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {latestResult?.warnings?.length > 0 && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 8,
                      fontSize: 11,
                      color: '#fcd34d',
                      background: 'rgba(245,158,11,0.10)',
                      border: '1px solid rgba(245,158,11,0.28)',
                    }}
                  >
                    {latestResult.warnings.join(' · ')}
                  </div>
                )}

                {activeDraft && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {(activeDraft.parts || []).map((part, pIdx) => (
                      <div
                        key={pIdx}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'rgba(255,255,255,.03)',
                          border: '1px solid rgba(255,255,255,.09)',
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: '#c4b5fd', marginBottom: 6 }}>
                          {part.name}
                        </div>
                        {(part.tables || []).map((t, tIdx) => (
                          <div
                            key={tIdx}
                            style={{
                              padding: '6px 8px',
                              marginBottom: 4,
                              borderRadius: 7,
                              background: 'rgba(255,255,255,.025)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{t.label}</div>
                              <div style={{ fontSize: 10.5, color: C.muted }}>
                                Columns: {(t.columns || []).map((c) => `${c.name} (${c.type})`).join(', ')} + Faculty Score (locked)
                              </div>
                            </div>
                            <Badge color="blue">{t.max_marks} marks</Badge>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}

                {activeDraft && (
                  <div style={{ marginTop: 'auto', paddingTop: 8, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      onClick={handleApply}
                      style={{
                        padding: '9px 16px',
                        borderRadius: 9,
                        border: 'none',
                        fontSize: 12.5,
                        fontWeight: 800,
                        background: 'linear-gradient(135deg, #10b981, #06b6d4)',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      ✓ Load Draft into Form Builder
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
