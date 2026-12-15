import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

const PRESET_MINUTES = [5, 10, 15, 30];

function defaultMsg(mins) {
  return `Server will undergo scheduled maintenance in ${mins} minute${mins === 1 ? '' : 's'}. Please save all your work immediately to avoid losing unsaved data.`;
}

function fmtCountdown(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function playAdminReadyChime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [587.33, 880.0]; // D5 -> A5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + i * 0.18 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.18 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.18);
      osc.stop(ctx.currentTime + i * 0.18 + 0.38);
    });
  } catch {
    // Ignore autoplay restrictions
  }
}

function fireDesktopNotification(title, body, tag) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        tag,
        requireInteraction: true,
      });
    } catch {
      // Ignore notification construction errors in restricted environments
    }
  }
}

export default function MaintenanceControlBar() {
  const profile = api.getProfile();
  const isAdmin = profile?.appraisal_role === 'admin' || profile?.appraisal_role === 'super_admin';

  const [status, setStatus] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [message, setMessage] = useState(defaultMsg(10));
  const [customEdited, setCustomEdited] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readyToastVisible, setReadyToastVisible] = useState(false);
  const [notifPerm, setNotifPerm] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  const syncedAtRef = useRef(Date.now());
  const syncedRemRef = useRef(0);

  const applyServerStatus = useCallback((data) => {
    setStatus(data);
    const rem = data?.is_active ? Math.max(0, Number(data.remaining_seconds || 0)) : 0;
    syncedRemRef.current = rem;
    syncedAtRef.current = Date.now();
    setRemaining(rem);
    window.dispatchEvent(new CustomEvent('pbas-maintenance-state', { detail: data }));
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const data = await api.maintenance.status();
      applyServerStatus(data);
    } catch {
      // Silent poll failure when server is temporarily restarting
    }
  }, [isAdmin, applyServerStatus]);

  // Initial fetch + 10-second sync poll
  useEffect(() => {
    if (!isAdmin) return;
    fetchStatus();
    const poll = setInterval(fetchStatus, 10000);
    const openHandler = () => {
      fetchStatus();
      setModalOpen(true);
    };
    window.addEventListener('pbas-open-maintenance-modal', openHandler);
    return () => {
      clearInterval(poll);
      window.removeEventListener('pbas-open-maintenance-modal', openHandler);
    };
  }, [isAdmin, fetchStatus]);

  // Smooth 1-second local countdown ticker
  useEffect(() => {
    if (!status?.is_active) {
      setReadyToastVisible(false);
      return;
    }
    const tick = setInterval(() => {
      const elapsed = Math.floor((Date.now() - syncedAtRef.current) / 1000);
      const nextRem = Math.max(0, syncedRemRef.current - elapsed);
      setRemaining(nextRem);
    }, 1000);
    return () => clearInterval(tick);
  }, [status?.is_active, status?.alert_id]);

  // ADMIN-ONLY Notification when the countdown hits 00:00!
  useEffect(() => {
    if (!isAdmin || !status?.is_active || !status?.alert_id) return;
    if (remaining > 0) return;

    const key = `pbas_admin_maint_ready_${status.alert_id}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      setReadyToastVisible(true);
      playAdminReadyChime();
      fireDesktopNotification(
        'PBAS Admin: Safe to Stop Server for Maintenance',
        `The ${status.duration_minutes || 10}-minute user warning countdown is complete. Online users have been alerted — you may now stop the server for updates.`,
        `pbas-admin-ready-${status.alert_id}`
      );
    } else {
      setReadyToastVisible(true);
    }
  }, [isAdmin, status?.is_active, status?.alert_id, status?.duration_minutes, remaining]);

  if (!isAdmin) return null;

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setNotifPerm(res);
    } catch {
      // Ignore
    }
  };

  const handleSelectMinutes = (m) => {
    setMinutes(m);
    if (!customEdited) {
      setMessage(defaultMsg(m));
    }
  };

  const handleActivate = async () => {
    setBusy(true);
    setError('');
    try {
      // Request OS desktop notification permission right inside the click gesture so the admin
      // is guaranteed to receive the "Safe to Stop Server" alert when the timer finishes.
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
        try {
          const p = await Notification.requestPermission();
          setNotifPerm(p);
        } catch {}
      }
      const mins = Math.max(1, Math.min(120, Number(minutes) || 10));
      const data = await api.maintenance.start({
        duration_minutes: mins,
        message: message.trim() || defaultMsg(mins),
      });
      applyServerStatus(data);
      setModalOpen(false);
    } catch (e) {
      setError(e.message || 'Failed to activate maintenance alert');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.maintenance.cancel();
      applyServerStatus(data);
      setReadyToastVisible(false);
      setModalOpen(false);
    } catch (e) {
      setError(e.message || 'Failed to clear maintenance alert');
    } finally {
      setBusy(false);
    }
  };

  const isReady = Boolean(status?.is_active && remaining === 0);

  return (
    <>
      {/* Top Active Maintenance Status Bar inside Admin Panel */}
      {status?.is_active && (
        <div style={{
          width: '100%',
          padding: '10px 20px',
          background: isReady
            ? 'linear-gradient(90deg, #065f46 0%, #047857 50%, #059669 100%)'
            : 'linear-gradient(90deg, #92400e 0%, #b45309 50%, #d97706 100%)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          flexWrap: 'wrap',
          fontSize: 12.5,
          fontWeight: 600,
          boxShadow: '0 4px 14px rgba(0,0,0,0.28)',
          zIndex: 90,
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{
              padding: '3px 9px', borderRadius: 6, fontFamily: 'monospace', fontSize: 13, fontWeight: 800,
              background: 'rgba(0,0,0,0.32)', letterSpacing: 0.6,
            }}>
              {isReady ? '00:00 READY' : `⏱ ${fmtCountdown(remaining)}`}
            </span>
            <span>
              {isReady
                ? 'Maintenance countdown complete — Safe to stop the server for updates now!'
                : `Maintenance alert LIVE for all online users — ${status.message}`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {notifPerm === 'default' && (
              <button
                type="button"
                onClick={requestNotifPermission}
                style={{
                  padding: '5px 10px', borderRadius: 7, fontSize: 11.5, fontWeight: 700,
                  background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.35)',
                  color: '#fff', cursor: 'pointer',
                }}
              >
                Enable Desktop Popup
              </button>
            )}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              style={{
                padding: '5px 10px', borderRadius: 7, fontSize: 11.5, fontWeight: 700,
                background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.35)',
                color: '#fff', cursor: 'pointer',
              }}
            >
              Manage
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              style={{
                padding: '5px 12px', borderRadius: 7, fontSize: 11.5, fontWeight: 800,
                background: '#fff', border: 'none',
                color: isReady ? '#065f46' : '#92400e', cursor: 'pointer',
              }}
            >
              {isReady ? 'Clear Alert (Done)' : 'Cancel Alert'}
            </button>
          </div>
        </div>
      )}

      {/* Admin-Only Floating Side Toast when Countdown Reaches 00:00 */}
      {isReady && readyToastVisible && (
        <div
          role="alert"
          style={{
            position: 'fixed', bottom: 24, right: 24, zIndex: 1100,
            width: 'min(390px, 92vw)',
            background: '#064e3b', color: '#ecfdf5',
            border: '2px solid #10b981', borderRadius: 14, padding: '16px 18px',
            boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <strong style={{ fontSize: 14, color: '#6ee7b7' }}>Safe to Stop Server Now</strong>
            <button
              type="button"
              onClick={() => setReadyToastVisible(false)}
              style={{ background: 'transparent', border: 'none', color: '#a7f3d0', cursor: 'pointer', fontSize: 14, fontWeight: 700 }}
            >
              ✕
            </button>
          </div>
          <p style={{ margin: '0 0 12px', fontSize: 12.5, lineHeight: 1.5, color: '#d1fae5' }}>
            The {status.duration_minutes || 10}-minute maintenance warning period has finished. All online users were notified to save their work — developers can now safely stop or update the server.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              disabled={busy}
              onClick={handleCancel}
              style={{
                padding: '7px 14px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                background: '#10b981', border: 'none', color: '#022c22', cursor: 'pointer',
              }}
            >
              Clear Alert After Maintenance
            </button>
          </div>
        </div>
      )}

      {/* Maintenance Broadcast Control Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 1200,
            background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(520px, 95vw)',
              background: 'var(--c-card, #111827)',
              color: 'var(--c-text, #f8fafc)',
              border: '1px solid var(--c-border, rgba(255,255,255,0.12))',
              borderRadius: 16, padding: 24,
              boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Server Maintenance Alert</h2>
                <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.75 }}>
                  Broadcasts a top sliding banner + desktop popup to all online users, then notifies admins when safe to stop the server.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'inherit', fontSize: 16, cursor: 'pointer', opacity: 0.7 }}
              >
                ✕
              </button>
            </div>

            {status?.is_active && (
              <div style={{
                padding: '12px 14px', borderRadius: 10, marginBottom: 16,
                background: isReady ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.14)',
                border: `1px solid ${isReady ? 'rgba(16,185,129,0.4)' : 'rgba(245,158,11,0.4)'}`,
                display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
              }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: isReady ? '#34d399' : '#fbbf24' }}>
                    {isReady ? 'COUNTDOWN COMPLETE — SAFE TO STOP SERVER' : `BROADCAST ACTIVE · ${fmtCountdown(remaining)} REMAINING`}
                  </div>
                  <div style={{ fontSize: 11, opacity: 0.8, marginTop: 2 }}>
                    Started by {status.started_by || 'Admin'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCancel}
                  style={{
                    padding: '7px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700,
                    background: isReady ? '#10b981' : '#ef4444', color: '#fff', border: 'none', cursor: 'pointer',
                  }}
                >
                  {isReady ? 'Clear Alert' : 'Cancel Alert'}
                </button>
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, marginBottom: 6, opacity: 0.85 }}>
                Warning Countdown Duration (Minutes)
              </label>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {PRESET_MINUTES.map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectMinutes(m)}
                    style={{
                      padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                      background: Number(minutes) === m ? '#f59e0b' : 'rgba(255,255,255,0.06)',
                      color: Number(minutes) === m ? '#111827' : 'inherit',
                      border: `1px solid ${Number(minutes) === m ? '#f59e0b' : 'rgba(255,255,255,0.15)'}`,
                    }}
                  >
                    {m} min{m === 10 ? ' (Default)' : ''}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={minutes}
                  onChange={e => handleSelectMinutes(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
                  style={{
                    width: 72, padding: '6px 9px', borderRadius: 8, fontSize: 12.5, fontFamily: 'monospace',
                    background: 'rgba(255,255,255,0.06)', color: 'inherit',
                    border: '1px solid rgba(255,255,255,0.18)',
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, marginBottom: 6, opacity: 0.85 }}>
                Alert Message Shown to Online Users
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={e => { setCustomEdited(true); setMessage(e.target.value); }}
                style={{
                  width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9,
                  fontSize: 12.5, fontFamily: 'inherit', resize: 'vertical',
                  background: 'rgba(255,255,255,0.05)', color: 'inherit',
                  border: '1px solid rgba(255,255,255,0.18)',
                }}
              />
            </div>

            <div style={{
              padding: '9px 12px', borderRadius: 9, marginBottom: 16, fontSize: 11.5,
              background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.28)',
              display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10,
            }}>
              <span>
                Admin Desktop Notification:{' '}
                <strong style={{ color: notifPerm === 'granted' ? '#34d399' : '#fbbf24' }}>
                  {notifPerm === 'granted' ? 'Enabled' : notifPerm === 'denied' ? 'Blocked in Browser Settings' : 'Will Request on Start'}
                </strong>
              </span>
              {notifPerm === 'default' && (
                <button
                  type="button"
                  onClick={requestNotifPermission}
                  style={{
                    padding: '4px 9px', borderRadius: 6, fontSize: 11, fontWeight: 700,
                    background: '#3b82f6', color: '#fff', border: 'none', cursor: 'pointer',
                  }}
                >
                  Allow Now
                </button>
              )}
            </div>

            {error && (
              <div style={{
                padding: '9px 12px', borderRadius: 8, marginBottom: 12, fontSize: 12,
                background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.4)', color: '#fca5a5',
              }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  padding: '9px 15px', borderRadius: 9, fontSize: 12.5, fontWeight: 600,
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.2)',
                  color: 'inherit', cursor: 'pointer',
                }}
              >
                Close
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleActivate}
                style={{
                  padding: '9px 18px', borderRadius: 9, fontSize: 12.5, fontWeight: 800,
                  background: 'linear-gradient(135deg, #f59e0b, #ea580c)',
                  color: '#fff', border: 'none', cursor: 'pointer',
                  boxShadow: '0 6px 20px rgba(234,88,12,0.35)',
                }}
              >
                {busy ? 'Broadcasting…' : `Activate ${minutes}-Min Maintenance Alert`}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
