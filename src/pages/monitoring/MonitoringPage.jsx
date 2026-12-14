import { useState, useEffect, useMemo, useCallback } from 'react';
import { C } from '../../constants/colors';
import { I } from '../../components/icons';
import PageHead from '../../components/PageHead';
import { api } from '../../api/client';
import {
  EVENT_META,
  getEventMeta,
  fmtTime,
  groupByDate,
  buildDisplayTags,
  triggerCsvDownload,
} from '../../utils/auditLogMeta';

const PAGE_SIZE = 100;

const TABS = [
  { key: 'all',      label: 'All Logs',          icon: I.list   },
  { key: 'security', label: 'Security Events',   icon: I.shield },
  { key: 'faculty',  label: 'Faculty & Reviews', icon: I.users  },
  { key: 'admin',    label: 'Admin Actions',     icon: I.clock  },
];

// ── Reusable UI ───────────────────────────────────────────────────────────────

function TabBtn({ active, icon: Icon, label, count, alert, onClick }) {
  return (
    <button className="act-btn" onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 7, padding: '7px 14px', borderRadius: 7,
      cursor: 'pointer', fontSize: 12, fontWeight: active ? 700 : 500, transition: 'all .15s',
      background: active ? `${C.accent}15` : 'transparent',
      border: `1px solid ${active ? C.accent : 'transparent'}`,
      color: active ? C.accent : C.muted,
    }}>
      <Icon size={13} stroke={active ? C.accent : C.muted} />
      {label}
      {typeof count === 'number' && count > 0 && (
        <span style={{
          fontSize: 9, fontWeight: 800, padding: '1px 6px', borderRadius: 4,
          background: alert ? `${C.red}25` : 'rgba(255,255,255,.08)',
          color: alert ? C.red : C.subtle,
          fontFamily: "'JetBrains Mono',monospace",
        }}>{count}</span>
      )}
    </button>
  );
}

function EmptyState({ icon: Icon = I.clock, title, sub }) {
  return (
    <div style={{
      borderRadius: 14, padding: '56px 24px', textAlign: 'center',
      background: 'rgba(255,255,255,.02)', border: '1px solid rgba(255,255,255,.05)',
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12, margin: '0 auto 14px',
        background: `${C.accent}10`, border: `1px solid ${C.accent}20`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon size={20} stroke={C.accent} />
      </div>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 5 }}>{title}</div>
      <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.7, maxWidth: 340, margin: '0 auto' }}>{sub}</div>
    </div>
  );
}

function TimelineRow({ entry, isLast }) {
  const cfg = getEventMeta(entry.type);
  const Icon = cfg.icon;
  const tags = buildDisplayTags(entry);

  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 12, flexShrink: 0 }}>
        <div style={{
          width: 9, height: 9, borderRadius: '50%', background: cfg.color,
          flexShrink: 0, marginTop: 6, boxShadow: `0 0 0 3px ${cfg.color}22`,
        }} />
        {!isLast && <div style={{ width: 1.5, flex: 1, background: 'rgba(255,255,255,.06)', marginTop: 4, minHeight: 22 }} />}
      </div>
      <div style={{ flex: 1, paddingBottom: isLast ? 0 : 12, minWidth: 0 }}>
        <div style={{
          padding: '10px 13px', borderRadius: 9,
          background: 'rgba(255,255,255,.025)', border: '1px solid rgba(255,255,255,.06)',
        }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9, minWidth: 0 }}>
              <div style={{
                width: 28, height: 28, borderRadius: 7, flexShrink: 0, marginTop: 1,
                background: `${cfg.color}15`, border: `1px solid ${cfg.color}28`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Icon size={12} stroke={cfg.color} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                    {entry.title || cfg.label}
                  </span>
                  <span style={{
                    fontSize: 9.5, fontWeight: 700, padding: '1px 6px', borderRadius: 4,
                    background: `${cfg.color}18`, border: `1px solid ${cfg.color}30`,
                    color: cfg.color, textTransform: 'uppercase', letterSpacing: .3,
                  }}>
                    {cfg.label}
                  </span>
                  {entry.target_deleted && (
                    <span title="This user account was deleted — their historical audit trail is permanently preserved" style={{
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
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 8 }}>
              {tags.map((t, i) => (
                <span key={i} style={{
                  fontSize: 10, padding: '1px 7px', borderRadius: 5,
                  background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.08)',
                  color: C.subtle, fontFamily: "'JetBrains Mono',monospace",
                }}>{t}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DateGroup({ dateKey, entries }) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: .6, textTransform: 'uppercase' }}>{dateKey}</span>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,.05)' }} />
        <span style={{ fontSize: 10, color: C.muted, fontFamily: "'JetBrains Mono',monospace" }}>{entries.length}</span>
      </div>
      {entries.map((e, i) => (
        <TimelineRow key={e.id} entry={e} isLast={i === entries.length - 1} />
      ))}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function MonitoringPage() {
  const [tab, setTab] = useState('all');
  const [cycles, setCycles] = useState([]);
  const [year, setYear] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deletedOnly, setDeletedOnly] = useState(false);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [catCounts, setCatCounts] = useState({ security: 0, faculty: 0, admin: 0 });
  const [typeCounts, setTypeCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [err, setErr] = useState(null);

  // Debounce search input slightly so typing doesn't spam requests
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 220);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    api.cycle.list()
      .then(c => setCycles((c || []).sort((a, b) => b.academic_year.localeCompare(a.academic_year))))
      .catch(() => {});
  }, []);

  const fetchLogs = useCallback(async ({ offset = 0, append = false } = {}) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setErr(null);
    try {
      const res = await api.logs.list({
        category: tab,
        type: typeFilter !== 'all' ? typeFilter : undefined,
        academic_year: year,
        search: debouncedSearch || undefined,
        include_deleted_only: deletedOnly ? 'true' : undefined,
        limit: PAGE_SIZE,
        offset,
      });
      const newItems = Array.isArray(res?.items) ? res.items : [];
      setItems(prev => (append ? [...prev, ...newItems] : newItems));
      setTotal(res?.total ?? newItems.length);
      if (res?.counts_by_category) setCatCounts(res.counts_by_category);
      if (res?.counts_by_type) setTypeCounts(res.counts_by_type);
    } catch (e) {
      setErr(e?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [tab, typeFilter, year, debouncedSearch, deletedOnly]);

  useEffect(() => {
    fetchLogs({ offset: 0, append: false });
  }, [fetchLogs]);

  const handleTabChange = (nextTab) => {
    setTab(nextTab);
    setTypeFilter('all');
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await api.logs.exportCsv({
        category: tab,
        type: typeFilter !== 'all' ? typeFilter : undefined,
        academic_year: year,
        search: debouncedSearch || undefined,
        include_deleted_only: deletedOnly ? 'true' : undefined,
      });
      triggerCsvDownload(blob, `pbas_audit_logs_${tab}_${year}.csv`);
    } catch (e) {
      setErr(e?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const availableTypeChips = useMemo(() => {
    return Object.entries(typeCounts)
      .filter(([, cnt]) => cnt > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [typeCounts]);

  const groups = useMemo(() => groupByDate(items), [items]);
  const allTotal = (catCounts.security || 0) + (catCounts.faculty || 0) + (catCounts.admin || 0);

  return (
    <div className="page-enter">
      <PageHead
        title="Activity Monitor"
        sub="Server-side immutable audit trail — security events, faculty/staff workflows, and admin actions (preserved even if users are deleted)"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="act-btn" onClick={() => fetchLogs({ offset: 0, append: false })} disabled={loading} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8,
              fontSize: 12, fontWeight: 600, cursor: 'pointer',
              background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.1)', color: C.text,
            }}>
              <I.refresh size={13} /> Refresh
            </button>
            <button className="act-btn" onClick={handleExport} disabled={exporting || total === 0} style={{
              display: 'flex', alignItems: 'center', gap: 6, padding: '7px 13px', borderRadius: 8,
              fontSize: 12, fontWeight: 600, cursor: total === 0 ? 'not-allowed' : 'pointer',
              background: `${C.accent}18`, border: `1px solid ${C.accent}40`, color: C.accent,
              opacity: total === 0 ? 0.5 : 1,
            }}>
              <I.dl size={13} /> {exporting ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        }
      />

      {/* Category tabs */}
      <div style={{
        display: 'flex', gap: 3, marginBottom: 16, padding: 4, flexWrap: 'wrap',
        background: 'rgba(255,255,255,.03)', borderRadius: 10,
        border: '1px solid rgba(255,255,255,.07)', width: 'fit-content',
      }}>
        {TABS.map(t => (
          <TabBtn
            key={t.key}
            active={tab === t.key}
            icon={t.icon}
            label={t.label}
            count={t.key === 'all' ? allTotal : (catCounts[t.key] || 0)}
            alert={t.key === 'security' && (catCounts.security || 0) > 0}
            onClick={() => handleTabChange(t.key)}
          />
        ))}
      </div>

      {/* Controls row: Year + Search + Deleted Users toggle */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={year} onChange={e => setYear(e.target.value)} style={{
          background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.12)',
          borderRadius: 7, padding: '6px 10px', color: C.text, fontSize: 12, cursor: 'pointer',
        }}>
          <option value="all">All Academic Years</option>
          {cycles.map(c => <option key={c.academic_year} value={c.academic_year}>{c.academic_year}</option>)}
        </select>

        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search user, email, school, action, or IP…"
          style={{
            background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.1)',
            borderRadius: 7, padding: '6px 11px', color: C.text, fontSize: 12,
            outline: 'none', width: 270,
          }}
        />

        <button
          className="act-btn"
          onClick={() => setDeletedOnly(v => !v)}
          style={{
            display: 'flex', alignItems: 'center', gap: 6, padding: '6px 11px', borderRadius: 7,
            fontSize: 11.5, fontWeight: deletedOnly ? 700 : 500, cursor: 'pointer',
            background: deletedOnly ? 'rgba(248,113,113,.15)' : 'rgba(255,255,255,.04)',
            border: `1px solid ${deletedOnly ? 'rgba(248,113,113,.45)' : 'rgba(255,255,255,.1)'}`,
            color: deletedOnly ? C.red : C.subtle,
          }}
        >
          <I.trash size={12} stroke={deletedOnly ? C.red : C.subtle} />
          Deleted Users Only
        </button>

        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: C.muted, fontFamily: "'JetBrains Mono',monospace" }}>
          Showing {items.length} of {total}
        </span>
      </div>

      {/* Dynamic Event-Type Filter Chips */}
      {availableTypeChips.length > 0 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="act-btn" onClick={() => setTypeFilter('all')} style={{
            padding: '4px 10px', borderRadius: 6, fontSize: 11, fontWeight: typeFilter === 'all' ? 700 : 500,
            cursor: 'pointer',
            background: typeFilter === 'all' ? `${C.accent}15` : 'transparent',
            border: `1px solid ${typeFilter === 'all' ? C.accent : 'rgba(255,255,255,.08)'}`,
            color: typeFilter === 'all' ? C.accent : C.muted,
          }}>
            All Types
          </button>
          {availableTypeChips.map(([k, cnt]) => {
            const cfg = EVENT_META[k] || getEventMeta(k);
            const active = typeFilter === k;
            return (
              <button key={k} className="act-btn" onClick={() => setTypeFilter(active ? 'all' : k)} style={{
                display: 'flex', alignItems: 'center', gap: 5, padding: '4px 10px', borderRadius: 6,
                cursor: 'pointer', fontSize: 11, fontWeight: active ? 700 : 500,
                background: active ? `${cfg.color}15` : 'transparent',
                border: `1px solid ${active ? cfg.color : 'rgba(255,255,255,.08)'}`,
                color: active ? cfg.color : C.muted,
              }}>
                <cfg.icon size={11} stroke={active ? cfg.color : C.muted} />
                {cfg.label}
                <span style={{ opacity: .6, marginLeft: 2, fontFamily: "'JetBrains Mono',monospace" }}>({cnt})</span>
              </button>
            );
          })}
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', padding: '40px 0', color: C.muted, fontSize: 13 }}>Loading audit logs…</div>}
      {err     && <div style={{ textAlign: 'center', padding: '24px 0', color: C.red, fontSize: 13 }}>{err}</div>}

      {!loading && !err && items.length === 0 && (
        <EmptyState
          icon={tab === 'security' ? I.shield : I.clock}
          title="No matching audit events"
          sub={
            deletedOnly
              ? 'No preserved logs found for deleted users under the current filters.'
              : 'Actions across logins, failed auth attempts, form submissions, reviews, and admin changes appear here automatically.'
          }
        />
      )}

      {!loading && !err && items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {groups.map(([dk, entries]) => (
            <DateGroup key={dk} dateKey={dk} entries={entries} />
          ))}

          {items.length < total && (
            <div style={{ textAlign: 'center', paddingTop: 8 }}>
              <button
                className="act-btn"
                disabled={loadingMore}
                onClick={() => fetchLogs({ offset: items.length, append: true })}
                style={{
                  padding: '8px 20px', borderRadius: 8, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.12)', color: C.text,
                }}
              >
                {loadingMore ? 'Loading more…' : `Load More (${total - items.length} remaining)`}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
