import { useState, useEffect, useMemo, useCallback } from 'react';
import { C } from '../../constants/colors';
import { I } from '../../components/icons';
import PageHead from '../../components/PageHead';
import { api } from '../../api/client';
import {
  getEventMeta,
  fmtTime,
  groupByDate,
  buildDisplayTags,
  triggerCsvDownload,
} from '../../utils/auditLogMeta';

const FILTERS = [
  { key: 'all',           label: 'All',             match: () => true },
  { key: 'users',         label: 'Users & Roles',   match: t => t.startsWith('user_') || t.startsWith('role_') || t === 'admin_login' },
  { key: 'schools_forms', label: 'Schools & Forms', match: t => t.startsWith('school_') || t.startsWith('department_') || t.startsWith('form_') },
  { key: 'cycles',        label: 'Cycles',          match: t => t.startsWith('cycle_') || t.startsWith('transition_') || t.startsWith('revert_') },
  { key: 'announcements', label: 'Announcements',   match: t => t.startsWith('announcement_') },
  { key: 'settings',      label: 'Settings',        match: t => t.startsWith('config_') || t.startsWith('module_') || t.startsWith('report_') || t.startsWith('backup_') },
];

function isToday(iso) {
  return iso && new Date(iso).toDateString() === new Date().toDateString();
}
function isThisWeek(iso) {
  return iso && (Date.now() - new Date(iso).getTime() < 7 * 86400 * 1000);
}

function EntryRow({ entry, isLast }) {
  const cfg  = getEventMeta(entry.type);
  const Icon = cfg.icon;
  const tags = buildDisplayTags(entry);

  return (
    <div style={{ display: 'flex', gap: 14 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flexShrink: 0 }}>
        <div style={{
          width: 10, height: 10, borderRadius: '50%', background: cfg.color,
          flexShrink: 0, marginTop: 5, boxShadow: `0 0 0 3px ${cfg.color}22`,
        }} />
        {!isLast && (
          <div style={{ width: 1.5, flex: 1, background: 'rgba(255,255,255,.06)', marginTop: 4, minHeight: 24 }} />
        )}
      </div>

      <div style={{ flex: 1, paddingBottom: isLast ? 0 : 14, minWidth: 0 }}>
        <div style={{
          padding: '11px 14px', borderRadius: 10,
          background: 'rgba(255,255,255,.025)',
          border: '1px solid rgba(255,255,255,.06)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
              <div style={{
                width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                background: `${cfg.color}15`, border: `1px solid ${cfg.color}28`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon size={13} stroke={cfg.color} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{entry.title || cfg.label}</span>
                  {entry.target_deleted && (
                    <span style={{
                      fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4,
                      background: 'rgba(248,113,113,.14)', border: '1px solid rgba(248,113,113,.35)',
                      color: C.red,
                    }}>
                      Deleted User
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2, lineHeight: 1.45, wordBreak: 'break-word' }}>
                  {entry.detail}
                </div>
              </div>
            </div>
            <span style={{ fontSize: 10, color: C.muted, flexShrink: 0, fontFamily: "'JetBrains Mono',monospace" }}>
              {fmtTime(entry.at)}
            </span>
          </div>

          {tags.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
              {tags.map((v, i) => (
                <span key={i} style={{
                  fontSize: 10, padding: '2px 8px', borderRadius: 6,
                  background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.08)',
                  color: C.subtle, fontFamily: "'JetBrains Mono',monospace",
                }}>
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const res = await api.logs.list({ category: 'admin', academic_year: 'all', limit: 500 });
      setLog(Array.isArray(res?.items) ? res.items : []);
    } catch (e) {
      setErr(e?.message || 'Failed to load admin history');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await api.logs.exportCsv({ category: 'admin', academic_year: 'all', search: search.trim() || undefined });
      triggerCsvDownload(blob, 'pbas_admin_history.csv');
    } catch (e) {
      setErr(e?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const filtered = useMemo(() => {
    const fObj = FILTERS.find(f => f.key === filter) || FILTERS[0];
    const q = search.trim().toLowerCase();
    return log.filter(e => {
      if (!fObj.match(e.type || '')) return false;
      if (q) {
        const text = `${e.title || ''} ${e.detail || ''} ${e.actor_email || ''} ${e.target_email || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [log, filter, search]);

  const groups = useMemo(() => groupByDate(filtered), [filtered]);
  const todayN = log.filter(e => isToday(e.at)).length;
  const weekN  = log.filter(e => isThisWeek(e.at)).length;

  return (
    <div className="page-enter">
      <PageHead
        title="Activity History"
        sub="Server-persisted record of all admin actions across all devices and sessions"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="act-btn" onClick={loadHistory} disabled={loading} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8,
              fontSize: 12, fontWeight: 600, cursor: 'pointer',
              background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)', color: C.text,
            }}>
              <I.refresh size={13} /> Refresh
            </button>
            <button className="act-btn" onClick={handleExport} disabled={exporting || log.length === 0} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8,
              fontSize: 12, fontWeight: 600, cursor: log.length === 0 ? 'not-allowed' : 'pointer',
              background: `${C.accent}18`, border: `1px solid ${C.accent}40`, color: C.accent,
              opacity: log.length === 0 ? 0.5 : 1,
            }}>
              <I.dl size={13} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        }
      />

      {/* Stats + Filter bar */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        {[
          { label: 'Total',     value: log.length, color: C.accent },
          { label: 'Today',     value: todayN,     color: C.green  },
          { label: 'This Week', value: weekN,      color: '#a78bfa'},
        ].map(s => (
          <div key={s.label} style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 14px', borderRadius: 9,
            background: `${s.color}0d`, border: `1px solid ${s.color}22`,
          }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: s.color }} />
            <span style={{ fontSize: 12, color: C.muted }}>{s.label}</span>
            <span style={{ fontSize: 16, fontWeight: 800, color: s.color, fontFamily: "'JetBrains Mono',monospace", marginLeft: 2 }}>{s.value}</span>
          </div>
        ))}

        <div style={{ flex: 1 }} />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search admin actions…"
          style={{
            background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.1)',
            borderRadius: 7, padding: '7px 11px', color: C.text, fontSize: 12, outline: 'none', width: 220,
          }}
        />
      </div>

      {/* Category chips */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {FILTERS.map(f => {
          const count = log.filter(e => f.match(e.type || '')).length;
          const active = filter === f.key;
          return (
            <button key={f.key} className="act-btn" onClick={() => setFilter(f.key)} style={{
              padding: '6px 12px', borderRadius: 7, fontSize: 12, fontWeight: active ? 700 : 500,
              cursor: 'pointer',
              border: `1px solid ${active ? C.accent : 'rgba(255,255,255,.08)'}`,
              background: active ? `${C.accent}15` : 'transparent',
              color: active ? C.accent : C.subtle,
            }}>
              {f.label}
              <span style={{ opacity: .55, fontSize: 11, marginLeft: 5 }}>({count})</span>
            </button>
          );
        })}
      </div>

      {loading && <div style={{ textAlign: 'center', padding: '48px 0', color: C.muted, fontSize: 13 }}>Loading admin history…</div>}
      {err     && <div style={{ textAlign: 'center', padding: '32px 0', color: C.red, fontSize: 13 }}>{err}</div>}

      {!loading && !err && log.length === 0 && (
        <div style={{
          borderRadius: 14, padding: '72px 24px', textAlign: 'center',
          background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: 14, margin: '0 auto 16px',
            background: `${C.accent}10`, border: `1px solid ${C.accent}20`,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <I.clock size={24} stroke={C.accent} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 6 }}>No admin actions yet</div>
          <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.7, maxWidth: 300, margin: '0 auto' }}>
            Actions like managing users, schools, dynamic forms, announcements, cycles, and security settings are recorded automatically on the server.
          </div>
        </div>
      )}

      {!loading && !err && log.length > 0 && filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '48px 0', color: C.muted, fontSize: 13 }}>
          No matching admin actions found.
        </div>
      )}

      {!loading && !err && filtered.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {groups.map(([dateKey, entries]) => (
            <div key={dateKey}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: .6, textTransform: 'uppercase' }}>{dateKey}</span>
                <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.05)' }} />
                <span style={{ fontSize: 10, color: C.muted, fontFamily: "'JetBrains Mono',monospace" }}>
                  {entries.length} action{entries.length !== 1 ? 's' : ''}
                </span>
              </div>
              {entries.map((entry, i) => (
                <EntryRow key={entry.id} entry={entry} isLast={i === entries.length - 1} />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
