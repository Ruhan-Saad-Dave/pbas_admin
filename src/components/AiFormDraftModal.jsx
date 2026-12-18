import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../api/client';
import { C } from '../constants/colors';
import { I } from './icons';
import Badge from './Badge';
import { blankDraft, selfScoreColumn } from '../utils/dynamicFormRegistry';

const SAMPLE_PROMPTS = [
  {
    label: 'School of Law (120 marks)',
    prompt:
      'Create an appraisal form for School of Law with Classroom Teaching & Case Method (40 marks), Legal Research Publications (40 marks), Moot Court & Legal Aid Clinic Mentorship (25 marks), and Institutional Committees (15 marks).',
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
        options: Array.isArray(col.options) && col.options.length ? col.options : (col.type === 'dropdown' || col.type === 'conditionalText' ? ['Option 1', 'Other'] : []),
        triggerValue: col.type === 'conditionalText' ? 'Other' : '',
        extraLabel: col.type === 'conditionalText' ? 'Please specify' : '',
      }));
      const scoreCol = { ...selfScoreColumn(), maxMarks };
      cols.push(scoreCol);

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setResult(null);
    setMode(currentDraft ? 'modify' : 'new');
    setFormName(currentDraft?.label || '');
    api.llm.status(true)
      .then(setLlmStatus)
      .catch(() => setLlmStatus({ available: false, reason: 'AI features are not available right now.' }));
  }, [open, currentDraft]);

  if (!open) return null;

  const llmAvailable = Boolean(llmStatus?.available);

  async function handleGenerate(e) {
    e.preventDefault();
    setError('');
    if (!llmAvailable) {
      setError('AI features are not available right now.');
      return;
    }
    if (!prompt.trim() && !file) {
      setError('Enter a prompt describing the form or upload a PDF/DOCX/TXT rubric document.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.llm.draftForm({
        prompt: prompt.trim(),
        formName: formName.trim(),
        existingForm: mode === 'modify' && currentDraft ? currentDraft : null,
        file,
      });
      setResult(res);
    } catch (err) {
      setError(err.message || 'Failed to generate AI form draft.');
    } finally {
      setLoading(false);
    }
  }

  function handleApply() {
    if (!result?.draft) return;
    const converted = convertAiDraftToBuilderForm(
      result.draft,
      mode === 'modify' ? currentDraft : null,
    );
    onApplyDraft(converted, result);
    onClose();
  }

  const inputStyle = {
    width: '100%', padding: '9px 11px', borderRadius: 8, fontSize: 12.5,
    color: C.text, background: 'var(--c-input-bg, rgba(255,255,255,.04))',
    border: '1px solid var(--c-border, rgba(255,255,255,.12))', outline: 'none', boxSizing: 'border-box',
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Dynamic Form Drafter"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: 'fixed', inset: 0, zIndex: 1200,
        background: 'rgba(2, 6, 23, 0.78)', backdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 18,
      }}
    >
      <div style={{
        width: '100%', maxWidth: 860, maxHeight: '90vh', overflow: 'hidden',
        borderRadius: 16, background: 'var(--c-card, #0f172a)',
        border: '1px solid var(--c-border, rgba(255,255,255,.12))',
        boxShadow: '0 24px 80px rgba(0,0,0,0.65)',
        display: 'flex', flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 20px', borderBottom: '1px solid var(--c-divider, rgba(255,255,255,.08))',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1, color: '#a78bfa' }}>
                Pluggable Local LLM · Human-in-the-Loop Drafter
              </span>
              {llmStatus && (
                <Badge color={llmAvailable ? 'green' : 'yellow'}>
                  {llmStatus.mode_label || (llmAvailable ? 'AI Online' : 'Unavailable (Offline)')}
                </Badge>
              )}
            </div>
            <h2 style={{ fontSize: 17, fontWeight: 800, color: C.text, margin: '4px 0 0' }}>
              Draft Dynamic Form from Prompt or Document
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700,
              background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.12)',
              color: C.subtle, cursor: 'pointer',
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '18px 20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {llmStatus && !llmAvailable && (
            <div style={{
              padding: '10px 13px', borderRadius: 9, fontSize: 12, fontWeight: 600,
              color: '#fcd34d', background: 'rgba(245,158,11,0.12)',
              border: '1px solid rgba(245,158,11,0.32)',
            }}>
              AI features are not available right now. This tool will unlock automatically once the Local LLM server is online.
            </div>
          )}
          <form onSubmit={handleGenerate} style={{ display: 'flex', flexDirection: 'column', gap: 12, opacity: llmAvailable ? 1 : 0.6 }}>
            {currentDraft && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => { setMode('new'); setFormName(''); }}
                  style={{
                    padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    background: mode === 'new' ? 'rgba(167,139,250,0.18)' : 'rgba(255,255,255,.04)',
                    border: `1px solid ${mode === 'new' ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,.1)'}`,
                    color: mode === 'new' ? '#c4b5fd' : C.muted,
                  }}
                >
                  Create Brand-New Form
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('modify'); setFormName(currentDraft.label || ''); }}
                  style={{
                    padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                    background: mode === 'modify' ? 'rgba(167,139,250,0.18)' : 'rgba(255,255,255,.04)',
                    border: `1px solid ${mode === 'modify' ? 'rgba(167,139,250,0.5)' : 'rgba(255,255,255,.1)'}`,
                    color: mode === 'modify' ? '#c4b5fd' : C.muted,
                  }}
                >
                  Modify Current Form ({currentDraft.label || 'Untitled'})
                </button>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.5, fontWeight: 600, color: C.subtle }}>
                Form Title (Optional — auto-inferred if blank)
                  <input
                    type="text"
                    disabled={!llmAvailable}
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g., School of Law Appraisal Form"
                    style={inputStyle}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.5, fontWeight: 600, color: C.subtle }}>
                  Upload Rubric Document (PDF, DOCX, TXT, MD · Max 5 MB)
                  <input
                    type="file"
                    disabled={!llmAvailable}
                    accept=".pdf,.docx,.txt,.md"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    style={{ ...inputStyle, padding: '6px 10px' }}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 11.5, fontWeight: 600, color: C.subtle }}>
                Prompt / Instructions
                <textarea
                  rows={3}
                  disabled={!llmAvailable}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the parts, tables, columns, and max marks you want (e.g., 'Create a form for School of Law with Classroom Teaching (40 marks), Legal Research (40 marks), and Moot Court Mentorship (20 marks)')."
                  style={{ ...inputStyle, resize: 'vertical' }}
                />
              </label>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>Examples:</span>
                {SAMPLE_PROMPTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    disabled={!llmAvailable}
                    onClick={() => setPrompt(sp.prompt)}
                    style={{
                      padding: '4px 9px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                      background: 'rgba(167,139,250,0.12)', border: '1px solid rgba(167,139,250,0.3)',
                      color: '#c4b5fd', cursor: llmAvailable ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>

            {error && (
              <div style={{
                padding: '9px 12px', borderRadius: 8, fontSize: 12, color: '#fca5a5',
                background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.3)',
              }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 11, color: C.muted }}>
                Drafts are never saved directly to the database — you review &amp; edit in the Form Builder first.
              </span>
              <button
                type="submit"
                disabled={loading || !llmAvailable}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 7,
                  padding: '9px 18px', borderRadius: 9, border: 'none',
                  cursor: (loading || !llmAvailable) ? 'not-allowed' : 'pointer',
                  background: llmAvailable ? 'linear-gradient(135deg, #8b5cf6, #06b6d4)' : 'rgba(148,163,184,0.22)',
                  color: '#fff',
                  fontSize: 12.5, fontWeight: 700, opacity: (loading || !llmAvailable) ? 0.55 : 1,
                }}
              >
                <I.idea size={14} stroke="currentColor" />
                {loading ? 'Generating Draft…' : 'Generate Form Draft'}
              </button>
            </div>
          </form>

          {/* Draft Preview Panel */}
          {result?.draft && (
            <div style={{
              marginTop: 4, padding: 16, borderRadius: 12,
              background: 'rgba(255,255,255,.03)', border: '1px solid rgba(34,211,238,.3)',
              display: 'flex', flexDirection: 'column', gap: 12,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, color: '#22d3ee' }}>
                    Validated Draft Preview · {result.summary?.parts_count} Parts · {result.summary?.tables_count} Tables · {result.summary?.total_marks} Total Marks
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginTop: 3 }}>
                    {result.draft.form_name}
                  </div>
                  {result.draft.description && (
                    <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>{result.draft.description}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleApply}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    padding: '9px 16px', borderRadius: 9, border: 'none', cursor: 'pointer',
                    background: 'linear-gradient(135deg, #10b981, #06b6d4)', color: '#fff',
                    fontSize: 12.5, fontWeight: 700,
                  }}
                >
                  <I.check size={14} stroke="currentColor" />
                  Load Draft into Form Builder →
                </button>
              </div>

              {(result.warnings || []).length > 0 && (
                <div style={{
                  padding: '8px 11px', borderRadius: 8, fontSize: 11.5, color: '#fcd34d',
                  background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.25)',
                }}>
                  {result.warnings.join(' ')}
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {result.draft.parts.map((part, pIdx) => (
                  <div
                    key={pIdx}
                    style={{
                      padding: 12, borderRadius: 9,
                      background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.07)',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 6 }}>
                      {part.name}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {part.tables.map((tbl, tIdx) => (
                        <div
                          key={tIdx}
                          style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            gap: 10, flexWrap: 'wrap', padding: '7px 10px', borderRadius: 7,
                            background: 'rgba(255,255,255,.03)',
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 12.5, fontWeight: 600, color: C.text }}>{tbl.label}</div>
                            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                              Columns: {tbl.columns.map((c) => `${c.name} (${c.type})`).join(' · ')} + Faculty Score (locked)
                            </div>
                          </div>
                          <Badge color="blue">Max {tbl.max_marks} marks</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
