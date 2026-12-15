import { C } from '../constants/colors';
import { I } from '../components/icons';

export const EVENT_META = {
  // Security events
  login_failed:          { label: 'Login Failed',          color: C.red,     icon: I.key,      category: 'security' },
  mfa_failed:            { label: 'MFA Failed',            color: C.red,     icon: I.lock,     category: 'security' },
  unauthorized:          { label: 'Unauthorized (401)',    color: C.red,     icon: I.lock,     category: 'security' },
  forbidden:             { label: 'Forbidden (403)',       color: C.orange,  icon: I.shield,   category: 'security' },
  rate_limited:          { label: 'Rate Limited (429)',    color: C.yellow,  icon: I.clock,    category: 'security' },
  forgot_password:       { label: 'Password Reset Req.',   color: C.orange,  icon: I.key,      category: 'security' },
  password_reset:        { label: 'Password Reset',        color: C.green,   icon: I.key,      category: 'security' },
  password_changed:      { label: 'Password Changed',      color: C.accent,  icon: I.key,      category: 'security' },

  // Faculty / Staff / Reviewer events
  login:                 { label: 'User Login',            color: C.accent,  icon: I.key,      category: 'faculty'  },
  save:                  { label: 'Draft Saved',           color: C.yellow,  icon: I.edit,     category: 'faculty'  },
  submission:            { label: 'Appraisal Submitted',   color: C.green,   icon: I.send,     category: 'faculty'  },
  review:                { label: 'Appraisal Reviewed',    color: '#a78bfa', icon: I.check,    category: 'faculty'  },
  part_d_released:       { label: 'Part D Released',       color: C.green,   icon: I.check,    category: 'faculty'  },
  nt_save:               { label: 'NT Draft Saved',        color: C.yellow,  icon: I.edit,     category: 'faculty'  },
  nt_submission:         { label: 'NT Submitted',          color: C.green,   icon: I.send,     category: 'faculty'  },
  nt_review:             { label: 'NT Reviewed',           color: '#a78bfa', icon: I.check,    category: 'faculty'  },
  document_uploaded:     { label: 'Document Uploaded',     color: C.accent,  icon: I.doc,      category: 'faculty'  },
  feedback_submitted:    { label: 'Feedback Submitted',    color: '#22d3ee', icon: I.chat,     category: 'faculty'  },

  // Admin actions
  admin_login:           { label: 'Admin Login',           color: C.accent,  icon: I.key,      category: 'admin'    },
  user_created:          { label: 'User Created',          color: C.green,   icon: I.addUser,  category: 'admin'    },
  users_bulk_imported:   { label: 'Users Imported',        color: C.green,   icon: I.users,    category: 'admin'    },
  user_updated:          { label: 'User Updated',          color: C.accent,  icon: I.edit,     category: 'admin'    },
  user_activated:        { label: 'User Activated',        color: C.green,   icon: I.check,    category: 'admin'    },
  user_deactivated:      { label: 'User Deactivated',      color: C.yellow,  icon: I.clock,    category: 'admin'    },
  user_deleted:          { label: 'User Deleted',          color: C.red,     icon: I.trash,    category: 'admin'    },
  user_progress_reset:   { label: 'Progress Reset',        color: C.orange,  icon: I.refresh,  category: 'admin'    },
  school_created:        { label: 'School Created',        color: C.green,   icon: I.school,   category: 'admin'    },
  school_updated:        { label: 'School Updated',        color: C.accent,  icon: I.school,   category: 'admin'    },
  school_deleted:        { label: 'School Deleted',        color: C.red,     icon: I.trash,    category: 'admin'    },
  school_force_delete:   { label: 'School Force Deleted',  color: C.red,     icon: I.trash,    category: 'admin'    },
  department_created:    { label: 'Department Created',    color: C.green,   icon: I.bldg,     category: 'admin'    },
  department_deleted:    { label: 'Department Deactivated',color: C.orange,  icon: I.bldg,     category: 'admin'    },
  role_assigned:         { label: 'Role Assigned',         color: C.green,   icon: I.badge,    category: 'admin'    },
  role_revoked:          { label: 'Role Removed',          color: C.orange,  icon: I.badge,    category: 'admin'    },
  form_section_created:  { label: 'Form Section Added',    color: C.green,   icon: I.layers,   category: 'admin'    },
  form_section_updated:  { label: 'Form Section Updated',  color: C.accent,  icon: I.layers,   category: 'admin'    },
  form_section_deleted:  { label: 'Form Section Removed',  color: C.red,     icon: I.layers,   category: 'admin'    },
  form_family_archived:  { label: 'Form Family Archived',  color: C.yellow,  icon: I.layers,   category: 'admin'    },
  form_family_deleted:   { label: 'Form Family Deleted',   color: C.red,     icon: I.trash,    category: 'admin'    },
  cycle_created:         { label: 'Cycle Created',         color: C.green,   icon: I.time,     category: 'admin'    },
  cycle_updated:         { label: 'Cycle Updated',         color: C.accent,  icon: I.time,     category: 'admin'    },
  cycle_deleted:         { label: 'Cycle Deleted',         color: C.red,     icon: I.trash,    category: 'admin'    },
  cycle_transitioned:    { label: 'Cycle Shifted',         color: C.green,   icon: I.refresh,  category: 'admin'    },
  cycle_reverted:        { label: 'Cycle Reverted',        color: C.yellow,  icon: I.refresh,  category: 'admin'    },
  announcement_created:  { label: 'Announcement Posted',   color: C.accent,  icon: I.send,     category: 'admin'    },
  announcement_updated:  { label: 'Announcement Updated',  color: '#a78bfa', icon: I.edit,     category: 'admin'    },
  announcement_deleted:  { label: 'Announcement Deleted',  color: C.red,     icon: I.trash,    category: 'admin'    },
  config_updated:        { label: 'Settings Updated',      color: C.orange,  icon: I.gear,     category: 'admin'    },
  maintenance_scheduled: { label: 'Maintenance Started',   color: C.yellow,  icon: I.clock,    category: 'admin'    },
  maintenance_cancelled: { label: 'Maintenance Cleared',   color: C.green,   icon: I.check,    category: 'admin'    },
  report_exported:         { label: 'Report Exported',          color: '#22d3ee', icon: I.dl,     category: 'admin'    },
  maintenance_started:     { label: 'Maintenance Started',      color: '#f59e0b', icon: I.bell,   category: 'admin'    },
  maintenance_stopped:     { label: 'Maintenance Cancelled',    color: '#94a3b8', icon: I.bell,   category: 'admin'    },
  analytics_access_updated:{ label: 'Analytics Policy Updated', color: '#22d3ee', icon: I.shield, category: 'admin'    },
  ai_form_draft_generated: { label: 'AI Form Draft Created',    color: '#a78bfa', icon: I.idea,   category: 'admin'    },
};

export function getEventMeta(type) {
  return EVENT_META[type] ?? {
    label: (type || 'Event').replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    color: C.muted,
    icon: I.clock,
    category: 'faculty',
  };
}

export function fmtTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

export function dateLabel(iso) {
  if (!iso) return 'Unknown Date';
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date(today);
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
}

export function groupByDate(entries) {
  const map = new Map();
  for (const e of entries) {
    const k = dateLabel(e.at);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(e);
  }
  return [...map.entries()];
}

const IGNORED_META_KEYS = new Set(['category', 'changes', 'timestamp', 'action', 'performed_by_id']);

export function buildDisplayTags(entry) {
  const tags = [];
  if (entry.academic_year) tags.push(`AY ${entry.academic_year}`);
  const meta = entry.meta && typeof entry.meta === 'object' ? entry.meta : {};

  if (meta.statusCode) tags.push(`HTTP ${meta.statusCode}`);
  if (meta.endpoint) tags.push(meta.endpoint);
  if (meta.ip) tags.push(`IP ${meta.ip}`);

  const seen = new Set(tags);
  for (const [k, v] of Object.entries(meta)) {
    if (IGNORED_META_KEYS.has(k) || k === 'statusCode' || k === 'endpoint' || k === 'ip') continue;
    if (v === null || v === undefined || v === '' || v === false) continue;
    if (Array.isArray(v)) {
      if (v.length > 0 && k === 'preserved_appraisals') {
        tags.push(`Preserved: ${v.slice(0, 3).join(' | ')}`);
      }
      continue;
    }
    if (typeof v === 'object') continue;
    const text = k === 'actor_email' ? `By: ${v}`
      : k === 'target_email' ? `Target: ${v}`
      : k === 'reviewer' ? `Reviewer: ${v}`
      : String(v);
    if (!seen.has(text)) {
      seen.add(text);
      tags.push(text);
    }
  }
  return tags.slice(0, 8);
}

export function triggerCsvDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
