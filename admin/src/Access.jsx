
import { useMemo, useState } from 'react';
import { api } from './api';
import { useApi, Load } from './Users';
import { when } from '../../shared/ist.mjs';

const icons = {
  shield: '🛡️',
  admin: '👑',
  finance: '💳',
  support: '🎧',
  game: '🎮',
  user: '👥',
  content: '🎨',
  viewer: '👁️',
  key: '🔑'
};

function roleIcon(name = '') {
  const n = name.toLowerCase();
  if (n.includes('super')) return icons.admin;
  if (n.includes('finance')) return icons.finance;
  if (n.includes('support')) return icons.support;
  if (n.includes('game')) return icons.game;
  if (n.includes('content')) return icons.content;
  if (n.includes('viewer')) return icons.viewer;
  if (n.includes('user')) return icons.user;
  return icons.shield;
}

function permissionGroup(permission) {
  const prefix = permission.split('.')[0];
  const groups = {
    users: 'Users',
    deposits: 'Payments',
    withdrawals: 'Payments',
    reports: 'Reports',
    records: 'Reports',
    games: 'Games',
    providers: 'Games',
    site: 'Appearance',
    announcements: 'Content',
    bonuses: 'Content',
    kyc: 'Verification',
    audit: 'Security',
    support: 'Support'
  };
  return groups[prefix] || 'Other Permissions';
}

function permissionLabel(value) {
  return value
    .replace(/\./g, ' · ')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, x => x.toUpperCase());
}

const style = `
.access-modern {
  --am-border: rgba(139,163,224,.17);
  --am-text: #eef3ff;
  --am-muted: #94a7ca;
  color: var(--am-text);
  width: 100%;
  min-width: 0;
  font-family: Inter, system-ui, sans-serif;
}
.access-modern * { box-sizing: border-box; }
.access-modern button,
.access-modern input,
.access-modern select {
  font: inherit;
}
.am-header {
  display:flex;
  justify-content:space-between;
  align-items:center;
  flex-wrap:wrap;
  gap:16px;
  margin-bottom:22px;
}
.am-eyebrow {
  font-size:11px;
  color:#a5a5ff;
  letter-spacing:2px;
  font-weight:800;
  text-transform:uppercase;
  margin-bottom:8px;
}
.am-title {
  margin:0;
  font-size:clamp(23px,2.7vw,30px);
  letter-spacing:-.8px;
  color:#f8faff;
  font-weight:800;
}
.am-subtitle {
  color:var(--am-muted);
  font-size:13px;
  margin:8px 0 0;
  line-height:1.7;
}
.am-btn {
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:8px;
  border:1px solid #445783;
  background:#1b2c50;
  color:#dce6ff;
  border-radius:11px;
  padding:11px 16px;
  min-height:42px;
  cursor:pointer;
  font-size:13px;
  font-weight:650;
  transition:.2s ease;
}
.am-btn:hover:not(:disabled) {
  border-color:#9187ff;
  background:#293c69;
  transform:translateY(-1px);
}
.am-btn:disabled {
  opacity:.45;
  cursor:not-allowed;
}
.am-primary {
  background:linear-gradient(110deg,#4f75ec,#8657e9);
  color:white;
  border-color:transparent;
  box-shadow:0 6px 20px #604deb29;
}
.am-primary:hover:not(:disabled) {
  background:linear-gradient(110deg,#6288ff,#9569fa);
}
.am-danger {
  background:#4d23384a;
  border-color:#a344655c;
  color:#ff9fb0;
}
.am-stats {
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:14px;
  margin-bottom:21px;
}
.am-stat {
  position:relative;
  overflow:hidden;
  border:1px solid var(--am-border);
  background:linear-gradient(135deg,#192a4b,#101d37);
  padding:20px;
  border-radius:17px;
}
.am-stat::after {
  content:'';
  position:absolute;
  width:100px;
  height:100px;
  right:-40px;
  top:-45px;
  border-radius:50%;
  background:#777bff13;
}
.am-stat-label {
  color:#a5b4d3;
  font-size:12px;
  margin-bottom:12px;
}
.am-stat-value {
  font-size:30px;
  font-weight:800;
  color:#fff;
  line-height:1;
}
.am-stat-foot {
  font-size:11px;
  color:#8298bf;
  margin-top:10px;
}
.am-toolbar {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  margin:0 0 18px;
}
.am-section-name {
  font-weight:750;
  font-size:16px;
  color:#eaf0ff;
}
.am-search {
  display:flex;
  align-items:center;
  gap:9px;
  width:min(100%,300px);
  background:#101d36;
  border:1px solid #34456c;
  border-radius:11px;
  padding:0 13px;
  color:#8da6d3;
}
.am-search:focus-within {
  border-color:#827fff;
}
.am-search input {
  min-width:0;
  width:100%;
  height:42px;
  background:transparent;
  color:#fff;
  outline:0;
  border:0;
  font-size:13px;
}
.am-search input::placeholder {
  color:#7e90b3;
}
.am-grid {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:15px;
}
.am-role {
  display:flex;
  flex-direction:column;
  min-width:0;
  padding:20px;
  border:1px solid var(--am-border);
  background:linear-gradient(145deg,#182947,#111d35);
  border-radius:18px;
  transition:border-color .2s,transform .2s;
}
.am-role:hover {
  border-color:#7376d86b;
  transform:translateY(-2px);
}
.am-role-top {
  display:flex;
  align-items:center;
  gap:12px;
}
.am-role-icon {
  width:46px;
  height:46px;
  flex-shrink:0;
  display:grid;
  place-items:center;
  border:1px solid #8798ff33;
  border-radius:14px;
  background:linear-gradient(135deg,#384e8d55,#8d60f02b);
  font-size:22px;
}
.am-role-info {
  min-width:0;
  flex:1;
}
.am-role-name {
  font-size:15px;
  font-weight:750;
  color:#f2f5ff;
  overflow-wrap:anywhere;
}
.am-role-type {
  color:#8195ba;
  font-size:11px;
  margin-top:5px;
}
.am-badge {
  flex-shrink:0;
  display:inline-flex;
  align-items:center;
  gap:5px;
  padding:6px 9px;
  border-radius:20px;
  font-size:10px;
  font-weight:750;
  background:#38c69a19;
  border:1px solid #38c69a43;
  color:#65e2b8;
}
.am-badge.protected {
  background:#a18bff19;
  color:#b9a8ff;
  border-color:#a18bff43;
}
.am-role-desc {
  font-size:12px;
  color:#9daed0;
  line-height:1.65;
  margin:17px 0;
  min-height:38px;
}
.am-permissions {
  display:flex;
  gap:6px;
  flex-wrap:wrap;
  margin-bottom:18px;
  align-content:flex-start;
}
.am-chip {
  padding:6px 9px;
  font-size:10px;
  font-weight:600;
  color:#b9c9ee;
  border-radius:7px;
  border:1px solid #53699c42;
  background:#5a76b216;
}
.am-chip.more {
  color:#c5b0ff;
  background:#7954e620;
}
.am-role-bottom {
  display:flex;
  justify-content:space-between;
  align-items:center;
  gap:12px;
  flex-wrap:wrap;
  border-top:1px solid #9eb3eb19;
  padding-top:15px;
  margin-top:auto;
}
.am-role-count {
  color:#96a8cb;
  font-size:12px;
}
.am-role-count strong {
  color:#dce5ff;
}
.am-panel {
  background:linear-gradient(145deg,#172846,#101c33);
  border:1px solid var(--am-border);
  border-radius:19px;
  padding:23px;
}
.am-panel-header {
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  flex-wrap:wrap;
  padding-bottom:20px;
  margin-bottom:22px;
  border-bottom:1px solid #a2b8ef22;
}
.am-panel h2 {
  color:#f4f7ff;
  font-size:20px;
  margin:0;
}
.am-panel p {
  font-size:12px;
  color:#97aacd;
  line-height:1.7;
}
.am-group {
  margin-bottom:16px;
  border:1px solid #50638c42;
  background:#0b193050;
  padding:17px;
  border-radius:14px;
}
.am-group-head {
  display:flex;
  justify-content:space-between;
  align-items:center;
  flex-wrap:wrap;
  gap:10px;
  margin-bottom:14px;
}
.am-group-title {
  font-weight:750;
  color:#e5ebff;
  font-size:14px;
}
.am-group-count {
  color:#97a9d0;
  font-size:11px;
}
.am-check-grid {
  display:grid;
  grid-template-columns:repeat(3,minmax(0,1fr));
  gap:10px;
}
.am-check {
  display:flex;
  align-items:center;
  gap:10px;
  padding:12px;
  border:1px solid #60729b30;
  border-radius:10px;
  background:#15274788;
  color:#c7d5f1;
  font-size:12px;
  cursor:pointer;
  overflow-wrap:anywhere;
}
.am-check:has(input:checked) {
  background:#6864f520;
  border-color:#9183ff70;
  color:#f1efff;
}
.am-check input {
  width:16px;
  height:16px;
  accent-color:#8876ff;
  flex-shrink:0;
}
.am-fields {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:15px;
}
.am-fields label {
  display:flex;
  flex-direction:column;
  gap:8px;
  color:#bfccea;
  font-size:12px;
  font-weight:600;
}
.am-fields input,
.am-fields select {
  width:100%;
  min-width:0;
  background:#0b1930;
  border:1px solid #45577e;
  border-radius:10px;
  padding:12px;
  min-height:44px;
  color:#fff;
  color-scheme:dark;
  outline:0;
}
.am-fields input:focus,
.am-fields select:focus {
  border-color:#8c81ff;
}
.am-actions {
  display:flex;
  flex-wrap:wrap;
  gap:10px;
  margin-top:22px;
}
.am-notice {
  padding:13px 15px;
  background:#205a4945;
  border:1px solid #4ad8a74d;
  border-radius:11px;
  color:#a5f4d4;
  margin-bottom:18px;
  font-size:13px;
}
.am-error {
  padding:12px;
  color:#ffb1c2;
  background:#a92e4b20;
  border:1px solid #ef718650;
  border-radius:10px;
  margin:12px 0;
}
.am-empty {
  text-align:center;
  padding:40px 20px;
  color:#9cafcf;
  border:1px dashed #536a94;
  border-radius:15px;
}
.am-readonly {
  padding:12px 15px;
  margin-bottom:17px;
  color:#c6d4f2;
  background:#344b7c3d;
  border:1px solid #6177b24a;
  border-radius:11px;
  font-size:12px;
}
.am-legacy-form .viewer-info {
  margin:0;
}
.am-legacy-form fieldset {
  min-width:0;
  border:0;
  margin:0;
  padding:0;
}
@media(max-width:900px) {
  .am-check-grid {
    grid-template-columns:repeat(2,minmax(0,1fr));
  }
}
@media(max-width:700px) {
  .am-grid { grid-template-columns:1fr; }
  .am-stats { gap:8px; }
  .am-stat { padding:14px 12px; }
  .am-stat-value { font-size:25px; }
  .am-stat-label { font-size:11px; }
  .am-stat-foot { font-size:10px; }
  .am-panel { padding:15px; }
  .am-check-grid { grid-template-columns:1fr; }
  .am-fields { grid-template-columns:1fr; }
  .am-search { width:100%; }
}
@media(max-width:400px) {
  .am-stats { grid-template-columns:1fr 1fr; }
  .am-stats .am-stat:last-child {
    grid-column:1/-1;
  }
}
@media(prefers-reduced-motion:reduce) {
  .am-role,.am-btn { transition:none; }
  .am-role:hover,.am-btn:hover { transform:none; }
}
`;

function ViewerEditor({ item, done, cancel }) {
  const [busy, setBusy] = useState(false);
  const [error, say] = useState('');
  const editing = !!item.id;

  async function submit(e) {
    e.preventDefault();
    if (busy || !done) return;

    const body = Object.fromEntries(
      new FormData(e.currentTarget)
    );

    if (!body.password) delete body.password;

    try {
      setBusy(true);
      say('');

      const data = await api(
        '/operations/viewers' +
          (editing ? '/' + item.id : ''),
        {
          method: editing ? 'PATCH' : 'POST',
          body: JSON.stringify(body)
        }
      );

      done(
        editing
          ? 'Access updated. Previous sessions have ended.'
          : 'Viewer ' + data.login +
            ' created with 10,000 demo coins. Use the same login on both panels.'
      );
    } catch (err) {
      say(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="viewer-info"
      onSubmit={submit}
    >
      <span className="viewer-pill">
        Read-only admin access
      </span>

      <h2>
        {editing
          ? 'Manage ' + item.email
          : 'Create viewer ID'}
      </h2>

      <p className="viewer-hint">
        {editing
          ? 'Changes sign out both panels. The existing demo balance is kept.'
          : 'One ID and password for both panels. The member gets 10,000 demo coins once and can play all five lottery games. No deposits or withdrawals.'}
      </p>

      <div className="am-fields">
        {editing ? (
          <>
            <label>
              Display name
              <input
                required
                name="name"
                maxLength={50}
                defaultValue={item.name}
              />
            </label>

            <label>
              Access
              <select
                name="status"
                defaultValue={item.status}
              >
                <option value="active">Active</option>
                <option value="disabled">Disabled</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Display name
              <input
                name="name"
                autoComplete="off"
                required
                maxLength={50}
                placeholder="Full name"
              />
            </label>

            <label>
              Viewer ID
              <input
                name="login"
                autoComplete="off"
                required
                minLength={4}
                maxLength={15}
                pattern="[a-zA-Z][a-zA-Z0-9_\-]{3,14}"
                placeholder="reviewer01"
              />
            </label>
          </>
        )}

        <label>
          {editing
            ? 'New password (optional)'
            : 'Password'}
          <input
            type="password"
            name="password"
            autoComplete="new-password"
            required={!editing}
            minLength={12}
            maxLength={64}
            placeholder="At least 12 characters"
          />
        </label>
      </div>

      {!editing && (
        <p className="viewer-hint">
          Use 4–15 characters for the ID.
          Start with a letter. Letters, numbers,
          underscores and hyphens are supported.
        </p>
      )}

      {error && (
        <p className="am-error" role="alert">
          {error}
        </p>
      )}

      <div className="am-actions">
        <button
          className="am-btn am-primary"
          disabled={busy}
        >
          {busy
            ? 'Saving…'
            : editing
              ? 'Save access'
              : 'Create viewer ID'}
        </button>

        <button
          type="button"
          className="am-btn"
          disabled={busy}
          onClick={cancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Access({
  page,
  readOnly,
  createViewer
}) {
  const state = useApi('/operations/team');
  const data = state.data;

  const [item, edit] = useState(
    createViewer && !readOnly
      ? { viewer: true }
      : null
  );
  const [notice, say] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');

  const isRole = page === 'Roles & permissions';

  const roles = useMemo(
    () => (data?.roles || []).filter(
      r => !['super_admin', 'club_viewer'].includes(r.name)
    ),
    [data]
  );

  const viewerRole = data?.roles?.find(
    r => r.name === 'club_viewer'
  );

  const filtered = useMemo(() => {
    if (!data) return [];

    const source = isRole
      ? data.roles
      : data.admins;

    const q = search.trim().toLowerCase();

    if (!q) return source;

    return source.filter(r => {
      const value = [
        r.label,
        r.name,
        r.email,
        r.status
      ].filter(Boolean).join(' ').toLowerCase();

      return value.includes(q);
    });
  }, [data, isRole, search]);

  const permissionGroups = useMemo(() => {
    const groups = {};

    for (const permission of data?.permissions || []) {
      const group = permissionGroup(permission);
      if (!groups[group]) groups[group] = [];
      groups[group].push(permission);
    }

    return groups;
  }, [data]);

  if (!data) return <Load state={state} />;

  const granted = roleId =>
    data.grants
      .filter(g => g.role_id === roleId)
      .map(g => g.permission);

  const protectedRole = r =>
    ['super_admin', 'club_viewer'].includes(r.name);

  function openEdit(value) {
    say('');
    edit(value);
  }

  async function submit(e) {
    e.preventDefault();

    if (readOnly || busy) return;
    if (!window.confirm('Apply these access changes?')) {
      return;
    }

    const form = new FormData(e.currentTarget);

    const body = isRole
      ? {
          role: item.id,
          grants: form.getAll('grants')
        }
      : {
          id: item.id,
          ...Object.fromEntries(form)
        };

    if (!body.password) delete body.password;

    try {
      setBusy(true);

      await api(
        '/operations/' + (isRole ? 'roles' : 'team'),
        {
          method: 'PUT',
          body: JSON.stringify(body)
        }
      );

      edit(null);
      say('Changes saved successfully.');
      state.reload();
    } catch (err) {
      say(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteViewer(r) {
    if (busy || readOnly) return;

    if (!window.confirm(
      'Delete viewer ' + r.email +
      ' permanently? Both panels will sign out. Member records will be retained.'
    )) return;

    try {
      setBusy(true);

      await api('/operations/viewers/' + r.id, {
        method: 'DELETE'
      });

      say('Viewer deleted.');
      state.reload();
    } catch (err) {
      say(err.message);
    } finally {
      setBusy(false);
    }
  }

  const title = isRole
    ? 'Roles & Permissions'
    : 'Administrators';

  const isViewer = item?.viewer;

  return (
    <section className="access-modern">
      <style>{style}</style>

      <div className="am-header">
        <div>
          <div className="am-eyebrow">
            KHELV CLUB · ACCESS CONTROL
          </div>

          <h1 className="am-title">{title}</h1>

          <p className="am-subtitle">
            {isRole
              ? 'Manage roles, access levels and module permissions.'
              : 'Manage your administrative team and viewer accounts.'}
          </p>
        </div>

        {!isRole && !item && (
          <div className="am-actions" style={{ margin: 0 }}>
            <button
              type="button"
              className="am-btn am-primary"
              disabled={readOnly}
              onClick={() => openEdit({ viewer: true })}
            >
              ＋ Create viewer ID
            </button>

            <button
              type="button"
              className="am-btn"
              disabled={readOnly}
              onClick={() => openEdit({})}
            >
              ＋ Add administrator
            </button>

            {readOnly && (
              <button
                type="button"
                className="am-btn"
                onClick={() => openEdit({})}
              >
                View form
              </button>
            )}
          </div>
        )}
      </div>

      {notice && (
        <div className="am-notice" role="status">
          ✓ {notice}
        </div>
      )}

      {readOnly && (
        <div className="am-readonly">
          👁️ Viewer mode — You can inspect access
          settings, but changes are disabled.
        </div>
      )}

      {!item && (
        <>
          <div className="am-stats">
            <div className="am-stat">
              <div className="am-stat-label">
                {isRole ? 'Total Roles' : 'Administrators'}
              </div>
              <div className="am-stat-value">
                {isRole ? data.roles.length : data.admins.length}
              </div>
              <div className="am-stat-foot">
                Configured accounts
              </div>
            </div>

            <div className="am-stat">
              <div className="am-stat-label">
                {isRole ? 'Editable Roles' : 'Active Accounts'}
              </div>
              <div className="am-stat-value">
                {isRole
                  ? data.roles.filter(
                      r => !protectedRole(r)
                    ).length
                  : data.admins.filter(
                      a => a.status === 'active'
                    ).length}
              </div>
              <div className="am-stat-foot">
                Available access
              </div>
            </div>

            <div className="am-stat">
              <div className="am-stat-label">
                {isRole ? 'Permissions' : 'Viewer Accounts'}
              </div>
              <div className="am-stat-value">
                {isRole
                  ? data.permissions.length
                  : data.admins.filter(
                      a => a.role_id === viewerRole?.id
                    ).length}
              </div>
              <div className="am-stat-foot">
                {isRole
                  ? 'Available permission types'
                  : 'Read-only role'}
              </div>
            </div>
          </div>

          <div className="am-toolbar">
            <div className="am-section-name">
              {isRole ? 'System Roles' : 'Team Members'}
              <span style={{
                color: '#8397bc',
                marginLeft: 9,
                fontSize: 12
              }}>
                ({filtered.length})
              </span>
            </div>

            <label className="am-search">
              <span aria-hidden="true">⌕</span>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder={
                  isRole
                    ? 'Search roles...'
                    : 'Search administrators...'
                }
                aria-label="Search"
              />
            </label>
          </div>

          {filtered.length === 0 ? (
            <div className="am-empty">
              No matching records found.
            </div>
          ) : (
            <div className="am-grid">
              {filtered.map(r => {
                const permissions = isRole
                  ? granted(r.id)
                  : [];

                const protectedItem = isRole &&
                  protectedRole(r);

                const viewer = !isRole &&
                  r.role_id === viewerRole?.id;

                const adminEditable = !isRole &&
                  roles.some(x => x.id === r.role_id);

                const canView = isRole
                  ? !protectedItem
                  : viewer || adminEditable;

                return (
                  <article className="am-role" key={r.id}>
                    <div className="am-role-top">
                      <div className="am-role-icon">
                        {roleIcon(
                          isRole
                            ? r.name
                            : viewer
                              ? 'viewer'
                              : data.roles.find(
                                  x => x.id === r.role_id
                                )?.name || 'admin'
                        )}
                      </div>

                      <div className="am-role-info">
                        <div className="am-role-name">
                          {r.label || r.name}
                        </div>
                        <div className="am-role-type">
                          {isRole
                            ? r.name.replace(/_/g, ' ')
                            : r.email}
                        </div>
                      </div>

                      {protectedItem ? (
                        <span className="am-badge protected">
                          🔒 Protected
                        </span>
                      ) : (
                        <span className="am-badge">
                          {isRole
                            ? '● Configured'
                            : r.status === 'active'
                              ? '● Active'
                              : '● ' + r.status}
                        </span>
                      )}
                    </div>

                    <p className="am-role-desc">
                      {isRole
                        ? r.name === 'super_admin'
                          ? 'Full system access with protected administrator privileges.'
                          : r.name === 'club_viewer'
                            ? 'Read-only admin access and demo player account.'
                            : 'Custom permissions for assigned administrative responsibilities.'
                        : 'Assigned role: ' +
                          (data.roles.find(
                            x => x.id === r.role_id
                          )?.label || 'Not assigned')}
                    </p>

                    {isRole ? (
                      <div className="am-permissions">
                        {protectedItem ? (
                          <span className="am-chip">
                            {r.name === 'super_admin'
                              ? 'Full system access'
                              : 'Read-only access'}
                          </span>
                        ) : (
                          <>
                            {permissions.slice(0, 5).map(p => (
                              <span className="am-chip" key={p}>
                                {permissionLabel(p)}
                              </span>
                            ))}

                            {permissions.length > 5 && (
                              <span className="am-chip more">
                                +{permissions.length - 5} more
                              </span>
                            )}

                            {permissions.length === 0 && (
                              <span className="am-chip">
                                No permissions assigned
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="am-permissions">
                        <span className="am-chip">
                          Created: {when(r.created_at)}
                        </span>
                        <span className="am-chip">
                          Last login: {when(r.last_login_at)}
                        </span>
                      </div>
                    )}

                    <div className="am-role-bottom">
                      <span className="am-role-count">
                        {isRole ? (
                          <>
                            <strong>
                              {protectedItem
                                ? 'Protected'
                                : permissions.length}
                            </strong>
                            {' '}
                            {protectedItem
                              ? 'role'
                              : 'permissions'}
                          </>
                        ) : (
                          <strong>
                            {viewer
                              ? 'Viewer ID'
                              : 'Admin account'}
                          </strong>
                        )}
                      </span>

                      <div style={{
                        display: 'flex',
                        gap: 7,
                        flexWrap: 'wrap'
                      }}>
                        {readOnly && canView && (
                          <button
                            type="button"
                            className="am-btn"
                            onClick={() => openEdit({
                              ...r,
                              viewer
                            })}
                          >
                            👁 View
                          </button>
                        )}

                        {!readOnly && isRole &&
                          !protectedItem && (
                          <button
                            type="button"
                            className="am-btn am-primary"
                            onClick={() => openEdit(r)}
                          >
                            ✎ Edit Permissions
                          </button>
                        )}

                        {!readOnly && !isRole &&
                          viewer && (
                          <>
                            <button
                              type="button"
                              className="am-btn am-primary"
                              onClick={() => openEdit({
                                ...r,
                                viewer: true
                              })}
                            >
                              Manage Access
                            </button>

                            <button
                              type="button"
                              className="am-btn am-danger"
                              disabled={busy}
                              onClick={() => deleteViewer(r)}
                            >
                              Delete
                            </button>
                          </>
                        )}

                        {!readOnly && !isRole &&
                          adminEditable && (
                          <button
                            type="button"
                            className="am-btn am-primary"
                            onClick={() => openEdit(r)}
                          >
                            ✎ Edit
                          </button>
                        )}

                        {!isRole && !viewer &&
                          !adminEditable && (
                          <span className="am-badge protected">
                            🔒 Protected
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {item && (
        <div className="am-panel">
          <div className="am-panel-header">
            <div>
              <div className="am-eyebrow">
                {isRole
                  ? 'PERMISSION EDITOR'
                  : 'ACCESS MANAGEMENT'}
              </div>
              <h2>
                {isViewer
                  ? item.id
                    ? 'Manage Viewer Access'
                    : 'Create Viewer ID'
                  : item.label ||
                    item.name ||
                    'New Administrator'}
              </h2>
              <p>
                {isRole
                  ? 'Select the permissions available to this role.'
                  : 'Manage account information and assigned access.'}
              </p>
            </div>

            <button
              type="button"
              className="am-btn"
              onClick={() => edit(null)}
            >
              ← Back to List
            </button>
          </div>

          {isViewer ? (
            <div className="am-legacy-form">
              <fieldset disabled={readOnly}>
                <ViewerEditor
                  item={item}
                  cancel={() => edit(null)}
                  done={msg => {
                    edit(null);
                    say(msg);
                    state.reload();
                  }}
                />
              </fieldset>
            </div>
          ) : (
            <form onSubmit={submit}>
              <fieldset
                disabled={readOnly || busy}
                style={{
                  border: 0,
                  margin: 0,
                  padding: 0,
                  minWidth: 0
                }}
              >
                {isRole ? (
                  <>
                    <div className="am-stats">
                      <div className="am-stat">
                        <div className="am-stat-label">
                          Role
                        </div>
                        <div style={{
                          fontSize: 16,
                          fontWeight: 750
                        }}>
                          {item.label || item.name}
                        </div>
                      </div>

                      <div className="am-stat">
                        <div className="am-stat-label">
                          Current Grants
                        </div>
                        <div className="am-stat-value">
                          {granted(item.id).length}
                        </div>
                      </div>

                      <div className="am-stat">
                        <div className="am-stat-label">
                          Available Permissions
                        </div>
                        <div className="am-stat-value">
                          {data.permissions.length}
                        </div>
                      </div>
                    </div>

                    {Object.entries(permissionGroups).map(
                      ([group, permissions]) => (
                        <div
                          className="am-group"
                          key={group}
                        >
                          <div className="am-group-head">
                            <div className="am-group-title">
                              {group}
                            </div>
                            <span className="am-group-count">
                              {permissions.length} options
                            </span>
                          </div>

                          <div className="am-check-grid">
                            {permissions.map(p => (
                              <label
                                className="am-check"
                                key={p}
                              >
                                <input
                                  type="checkbox"
                                  name="grants"
                                  value={p}
                                  defaultChecked={
                                    granted(item.id).includes(p)
                                  }
                                />
                                <span>
                                  {permissionLabel(p)}
                                </span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )
                    )}
                  </>
                ) : (
                  <div className="am-fields">
                    <label>
                      Name
                      <input
                        name="name"
                        required
                        defaultValue={item.name || ''}
                      />
                    </label>

                    <label>
                      Email
                      <input
                        type="email"
                        name="email"
                        required
                        defaultValue={item.email || ''}
                      />
                    </label>

                    <label>
                      Role
                      <select
                        name="role_id"
                        defaultValue={item.role_id || ''}
                        required
                      >
                        <option value="">
                          Select Role
                        </option>
                        {roles.map(r => (
                          <option
                            key={r.id}
                            value={r.id}
                          >
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label>
                      Status
                      <select
                        name="status"
                        defaultValue={
                          item.status || 'disabled'
                        }
                      >
                        <option value="active">
                          Active
                        </option>
                        <option value="disabled">
                          Disabled
                        </option>
                      </select>
                    </label>

                    <label>
                      New Password
                      {item.id ? ' (optional)' : ''}
                      <input
                        type="password"
                        autoComplete="new-password"
                        name="password"
                        minLength={12}
                        maxLength={64}
                        required={!item.id}
                      />
                    </label>
                  </div>
                )}

                <div className="am-actions">
                  <button
                    type="submit"
                    className="am-btn am-primary"
                    disabled={readOnly || busy}
                  >
                    {busy
                      ? 'Saving Changes…'
                      : '✓ Save Changes'}
                  </button>

                  <button
                    type="button"
                    className="am-btn"
                    onClick={() => edit(null)}
                  >
                    Cancel
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </div>
      )}

      {!isRole && readOnly && !item && (
        <details style={{ marginTop: 20 }}>
          <summary style={{
            color: '#aebfff',
            cursor: 'pointer'
          }}>
            View viewer form
          </summary>

          <div className="am-panel am-legacy-form">
            <fieldset disabled>
              <ViewerEditor item={{ viewer: true }} />
            </fieldset>
          </div>
        </details>
      )}
    </section>
  );
}
