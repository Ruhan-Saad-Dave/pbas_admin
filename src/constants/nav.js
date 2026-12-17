import { I } from '../components/icons';

export const NAV = [
  {
    label: "Dashboard",
    icon: I.home,
    desc: "High-level appraisal progress, active cycles, scores, and pending review queues.",
    children: [
      {
        label: "Overview",
        icon: I.eye,
        path: "/",
        desc: "Live university-wide KPIs, school submission progress, dynamic form stats, and quick jump to HR Analytics.",
      },
      {
        label: "Appraisal Cycle",
        icon: I.refresh,
        path: "/cycle",
        desc: "Create new academic years, open or close appraisal cycles, and manage submission deadlines.",
      },
      {
        label: "All Scores",
        icon: I.eye,
        path: "/marks",
        desc: "Compare self-appraisal scores alongside HOD, Director, Dean, Registrar, and VC marks for every faculty member.",
      },
      {
        label: "Pending Reviews",
        icon: I.clock,
        path: "/marks/pending",
        desc: "Track appraisals waiting at each reviewer stage so bottlenecks can be followed up quickly.",
      },
    ],
  },
  {
    label: "User Registration",
    icon: I.users,
    desc: "Manage faculty, non-teaching staff, reviewer roles, and login credentials.",
    children: [
      {
        label: "User List",
        icon: I.list,
        path: "/faculty",
        desc: "Search, filter, edit roles/schools, activate/deactivate accounts, or reset individual appraisal progress.",
      },
      {
        label: "Add User",
        icon: I.addUser,
        path: "/faculty/add",
        desc: "Register a new faculty member, non-teaching staff member, reviewer, or administrator.",
      },
      {
        label: "Reset Password",
        icon: I.lock,
        path: "/credentials/reset",
        desc: "Securely reset login credentials for users who are locked out or forgot their password.",
      },
    ],
  },
  {
    label: "Schools",
    icon: I.bldg,
    desc: "Configure academic schools, departments, HODs, and default appraisal form mappings.",
    children: [
      {
        label: "All Schools",
        icon: I.list,
        path: "/schools",
        desc: "View and edit schools, departments, approval chains (HOD → Director → Dean → VC), and assigned form types.",
      },
      {
        label: "Add School",
        icon: I.addUser,
        path: "/schools/add",
        desc: "Create a new school or research center with its track, approval hierarchy, and default form.",
      },
    ],
  },
  {
    label: "Appraisal",
    icon: I.star,
    desc: "Control submission dates and monitor live submission status across the university.",
    children: [
      {
        label: "Submission Window",
        icon: I.doc,
        path: "/appraisal/window",
        desc: "Enable/disable appraisal modules and schedule when faculty can start or finish submissions.",
      },
      {
        label: "Submission Status",
        icon: I.check,
        path: "/appraisal/status",
        desc: "Inspect submitted vs pending faculty across all schools and drill into individual submission statuses.",
      },
    ],
  },
  {
    label: "NT Workflow",
    icon: I.layers,
    desc: "Configure non-teaching staff designations and multi-step approval routes.",
    children: [
      {
        label: "Designations",
        icon: I.star,
        path: "/workflow/designations",
        desc: "Define non-teaching reviewer designations (Reporting Officer, Registrar, VC, or custom roles).",
      },
      {
        label: "Workflow Templates",
        icon: I.doc,
        path: "/workflow/templates",
        desc: "Build and assign ordered approval chains for non-teaching staff appraisals.",
      },
    ],
  },
  {
    label: "Dynamic Form",
    icon: I.edit,
    desc: "Create or update custom yearly appraisal forms without writing code.",
    children: [
      {
        label: "Form Builder",
        icon: I.edit,
        path: "/forms/dynamic-form",
        desc: "Design custom appraisal parts, tables, mark caps, and fields — or draft a form from a prompt/rubric with AI.",
      },
    ],
  },
  {
    label: "Feedback",
    icon: I.chat,
    desc: "Review faculty queries, bug reports, and support requests.",
    children: [
      {
        label: "Queries & Bugs",
        icon: I.bug,
        path: "/feedback",
        desc: "Read and resolve feedback, technical issues, and screenshots submitted by faculty and staff.",
      },
    ],
  },
  {
    label: "Announcements",
    icon: I.bell,
    desc: "Publish portal-wide notices and deadline reminders.",
    children: [
      {
        label: "Create Notice",
        icon: I.edit,
        path: "/announcements",
        desc: "Post targeted announcements shown directly inside the Faculty and Reviewer portals.",
      },
    ],
  },
  {
    label: "Export Reports",
    icon: I.dl,
    adminOnly: true,
    desc: "Download structured CSV datasets for offline analysis and audits.",
    children: [
      {
        label: "Download CSV",
        icon: I.dl,
        path: "/export",
        desc: "Export faculty directories and appraisal submission sheets in CSV format for Excel or NAAC/IQAC records.",
      },
    ],
  },
  {
    label: "HR Analytics",
    icon: I.chart,
    desc: "Launch the dedicated interactive HR, Dynamic Form & Research Analytics portal.",
    children: [
      {
        label: "Open HR Portal",
        icon: I.trend,
        path: "/Analytics",
        analyticsHandoff: true,
        desc: "Opens the Analytics Portal in a new tab with your active session (Executive Reports, Custom Charts & Research Intelligence).",
      },
    ],
  },
  {
    label: "Activity Log",
    icon: I.list,
    desc: "Tamper-resistant audit trail of admin and user actions.",
    children: [
      {
        label: "Activity Monitor",
        icon: I.monitor,
        path: "/monitoring",
        desc: "Inspect chronological audit logs of logins, edits, form changes, and deletions (retained even after user deletion).",
      },
    ],
  },
  {
    label: "Developer",
    icon: I.bug,
    adminOnly: true,
    superAdminOnly: true,
    desc: "Super Admin controls for security policies, backups, LLM status, and year transitions.",
    children: [
      {
        label: "System Settings",
        icon: I.monitor,
        path: "/settings",
        desc: "Configure SMTP email notifications, portal defaults, and core system preferences.",
      },
      {
        label: "Security",
        icon: I.lock,
        path: "/settings/security",
        desc: "Manage Analytics Portal role permissions & data scopes, inspect Local LLM VM status, and review security settings.",
      },
      {
        label: "Database Utilities",
        icon: I.refresh,
        path: "/developer/migrate",
        desc: "Run maintenance utilities such as migrating uploaded proof file URLs or cleaning legacy remark text.",
      },
      {
        label: "Backup & Restore",
        icon: I.dl,
        path: "/developer/backup",
        desc: "Download full PostgreSQL database and uploads backups, or restore from an archived snapshot.",
      },
      {
        label: "Delete Academic Years",
        icon: I.trash,
        path: "/developer/transition",
        desc: "Safely transition between academic cycles or purge old test cycle records with confirmation.",
      },
    ],
  },
];

export function findNavMeta(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  for (const sec of NAV) {
    for (const child of sec.children || []) {
      const target = (child.path || '').replace(/\/+$/, '') || '/';
      if (target === clean) {
        return {
          section: sec.label,
          label: child.label,
          desc: child.desc || sec.desc || '',
        };
      }
    }
  }
  return null;
}
