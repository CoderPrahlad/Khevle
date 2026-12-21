
import { useEffect, useState } from 'react';
import { api } from './api';
import './Content.css';
import { HomeArt, Picture } from './Settings';
import { Pager } from './Users';
import {
  when,
  inputIST as localTime,
  fromInputIST
} from '../../shared/ist.mjs';

const forms = {
  banners: {
    image_url: '',
    starts_at: null,
    ends_at: null,
    link_url: '/activity',
    sort_order: 0,
    is_active: 1
  },

  announcements: {
    title: '',
    body: '',
    is_active: 1
  },

  bonuses: {
    name: '',
    code: '',
    type: 'daily',
    amount: 1,
    description: '',
    valid_from: null,
    valid_to: null,
    is_active: 1
  },

  game_categories: {
    image_url: null,
    name: '',
    code: '',
    sort_order: 0,
    is_active: 1
  },

  games: {
    code: '',
    featured: 0,
    is_new: 0,
    title: '',
    category_id: 0,
    status: 'active',
    sort_order: 0,
    image_url: null,
    is_popular: 0
  }
};

const labels = {
  image_url: 'Game artwork',
  link_url: 'Open page',
  is_active: 'Visible',
  sort_order: 'Display order',
  starts_at: 'Start (IST)',
  ends_at: 'End (IST)',
  is_popular: 'Popular game',
  is_new: 'New game',
  featured: 'Featured game',
  category_id: 'Game category',
  amount: 'Demo coins',
  valid_from: 'Starts (IST)',
  valid_to: 'Ends (IST)',
  code: 'Unique code',
  type: 'Reward type',
  title: 'Game title',
  name: 'Name',
  status: 'Status',
  body: 'Message',
  description: 'Description'
};

const css = `
.studio-modern {
  width: 100%;
  min-width: 0;
  color: #edf2ff;
  font-family: Inter, system-ui, sans-serif;
}

.studio-modern * {
  box-sizing: border-box;
}

.studio-modern .studio-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 20px;
  padding: 25px;
  margin-bottom: 22px;
  border: 1px solid #8297dc30;
  border-radius: 19px;
  background:
    radial-gradient(
      ellipse at 100% 0%,
      #7253c92b,
      transparent 65%
    ),
    linear-gradient(135deg,#1b3054,#111d35);
}

.studio-kicker {
  color: #b6a6ff;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.8px;
  margin-bottom: 9px;
}

.studio-header h2 {
  font-size: 25px;
  font-weight: 800;
  letter-spacing: -.7px;
  color: #f5f7ff;
  margin: 0;
}

.studio-header p {
  color: #9db0d5;
  font-size: 12px;
  line-height: 1.8;
  margin: 8px 0 0;
}

.studio-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.studio-modern .studio-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 40px;
  padding: 10px 16px;
  border: 1px solid #8298d23b;
  border-radius: 10px;
  background: #26395d;
  color: #dbe5ff;
  font-size: 12px;
  font-weight: 650;
  text-decoration: none;
  cursor: pointer;
  transition: .2s ease;
}

.studio-modern .studio-btn.primary {
  color: white;
  background: linear-gradient(
    110deg,#4e75ef,#855ce7
  );
  border-color: #b0a0ff50;
  box-shadow: 0 6px 18px #6d59db30;
}

.studio-modern .studio-btn:hover:not(:disabled) {
  filter: brightness(1.16);
  transform: translateY(-1px);
}

.studio-modern .studio-btn:disabled {
  opacity: .4;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

/* SUMMARY CARDS */

.studio-stats {
  display: grid;
  grid-template-columns: repeat(4,minmax(0,1fr));
  gap: 14px;
  margin-bottom: 22px;
}

.studio-stat {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  padding: 19px 16px;
  border: 1px solid #8297dc29;
  border-radius: 16px;
  background: linear-gradient(
    145deg,#192b49,#111d34
  );
}

.studio-stat-icon {
  width: 47px;
  height: 47px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: #7c70e824;
  color: #b9aaff;
  border: 1px solid #9b8cff30;
}

.studio-stat-icon.green {
  color: #65e3b3;
  background: #29c78d18;
  border-color: #36c99230;
}

.studio-stat-icon.orange {
  color: #ffc477;
  background: #e9ad4b18;
  border-color: #e9ad4b30;
}

.studio-stat-icon.blue {
  color: #8abaff;
  background: #5486e91c;
  border-color: #5486e930;
}

.studio-stat span {
  display: block;
  font-size: 11px;
  color: #9fb2d6;
  margin-bottom: 5px;
}

.studio-stat strong {
  display: block;
  color: #f4f7ff;
  font-size: 26px;
  font-weight: 800;
}

/* MAIN PANEL */

.studio-panel {
  min-width: 0;
  background: #121f35;
  border: 1px solid #8197cc2e;
  border-radius: 18px;
  padding: 20px;
}

.studio-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 11px;
  margin-bottom: 20px;
}

.studio-search {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 180px;
  min-height: 44px;
  padding: 0 13px;
  border: 1px solid #8197cc40;
  border-radius: 11px;
  background: #0c182e;
  color: #91a5c9;
}

.studio-modern .studio-search input {
  width: 100%;
  min-width: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
  outline: none;
  color: #eaf0ff;
  font-size: 12px;
  padding: 12px 0;
}

.studio-search:focus-within {
  border-color: #9b8cff;
  box-shadow: 0 0 0 3px #9b8cff15;
}

.studio-modern .studio-toolbar select {
  min-height: 44px;
  padding: 10px 13px;
  border: 1px solid #8197cc40;
  border-radius: 10px;
  background: #0c182e;
  color: #dce5ff;
  font-size: 12px;
  color-scheme: dark;
  outline: none;
}

.studio-result-count {
  color: #91a5c9;
  font-size: 11px;
  margin: 0 0 17px;
}

/* GAME CARDS */

.studio-game-grid {
  display: grid;
  grid-template-columns: repeat(
    auto-fill,minmax(min(100%,220px),1fr)
  );
  gap: 17px;
}

.studio-game-card {
  min-width: 0;
  overflow: hidden;
  background: linear-gradient(
    145deg,#1a2b47,#152139
  );
  border: 1px solid #8197cc30;
  border-radius: 15px;
  transition: .2s ease;
}

.studio-game-card:hover {
  border-color: #9a8cf480;
  box-shadow: 0 10px 25px #00000026;
  transform: translateY(-2px);
}

.studio-art {
  position: relative;
  width: 100%;
  height: 145px;
  display: grid;
  place-items: center;
  overflow: hidden;
  background:
    radial-gradient(
      ellipse at top,
      #526caa65,
      transparent 75%
    ),
    linear-gradient(145deg,#263d69,#121c36);
}

.studio-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.studio-art-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: #aebfff;
}

.studio-art-fallback span {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1px;
  text-transform: uppercase;
}

.studio-art-status {
  position: absolute;
  top: 11px;
  right: 11px;
}

.studio-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 30px;
  font-size: 10px;
  font-weight: 700;
  text-transform: capitalize;
  color: #b4c4e8;
  background: #253653;
  border: 1px solid #8197cc30;
}

.studio-status::before {
  content: '';
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.studio-status.active,
.studio-status.visible {
  background: #123f37;
  color: #78edbb;
  border-color: #36c99240;
}

.studio-status.disabled,
.studio-status.hidden {
  background: #4c293b;
  color: #ff9fb2;
  border-color: #f0718a40;
}

.studio-status.maintenance {
  background: #4a3b26;
  color: #ffd18c;
  border-color: #e9ad4b40;
}

.studio-game-body {
  padding: 16px;
}

.studio-game-body h3 {
  margin: 0 0 7px;
  font-size: 16px;
  color: #f3f6ff;
  font-weight: 750;
  overflow-wrap: anywhere;
}

.studio-game-code {
  color: #91a5c9;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.studio-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 13px 0;
  min-height: 22px;
}

.studio-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 7px;
  border-radius: 6px;
  background: #7995db16;
  color: #b2c6f1;
  font-size: 9px;
  font-weight: 700;
}

.studio-tag.gold {
  color: #ffd180;
  background: #e9ad4b19;
}

.studio-tag.purple {
  color: #d2b4ff;
  background: #9c6eea20;
}

.studio-game-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 11px 0;
  border-top: 1px solid #8197cc20;
  font-size: 11px;
  color: #91a5c9;
}

.studio-game-meta strong {
  color: #d7e2fb;
  font-size: 11px;
}

.studio-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}

.studio-card-actions .studio-btn {
  flex: 1;
  min-height: 36px;
  padding: 8px 10px;
  font-size: 11px;
}

/* LIST VIEW */

.studio-list {
  display: grid;
  gap: 9px;
}

.studio-list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 15px;
  padding: 15px;
  border: 1px solid #8197cc24;
  border-radius: 12px;
  background: #172640;
}

.studio-list-main {
  flex: 1;
  min-width: 150px;
  overflow-wrap: anywhere;
}

.studio-list-main strong {
  color: #eaf0ff;
  font-size: 13px;
}

.studio-list-main small {
  display: block;
  color: #9db0d5;
  font-size: 11px;
  margin-top: 7px;
  line-height: 1.7;
}

/* EDITOR */

.studio-editor {
  padding: 23px;
  background: linear-gradient(
    145deg,#192b49,#111d34
  );
  border: 1px solid #8197cc35;
  border-radius: 18px;
  margin-bottom: 20px;
}

.studio-editor-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  margin-bottom: 24px;
}

.studio-editor-header h3 {
  color: #f2f5ff;
  font-size: 20px;
  margin: 0;
}

.studio-editor-header p {
  color: #9db0d5;
  font-size: 12px;
  margin: 7px 0 0;
}

.studio-fields {
  display: grid;
  grid-template-columns: repeat(2,minmax(0,1fr));
  gap: 18px;
}

.studio-field {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 9px;
  min-width: 0;
  color: #d4dff7;
  font-size: 12px;
  font-weight: 650;
}

.studio-field.full {
  grid-column: 1 / -1;
}

.studio-modern .studio-field input:not([type=checkbox]),
.studio-modern .studio-field select,
.studio-modern .studio-field textarea {
  width: 100%;
  min-width: 0;
  min-height: 43px;
  padding: 11px 13px;
  border: 1px solid #8197cc40;
  border-radius: 10px;
  background: #0d1930;
  color: #eaf0ff;
  font-size: 13px;
  color-scheme: dark;
  outline: none;
}

.studio-modern .studio-field input:focus,
.studio-modern .studio-field select:focus,
.studio-modern .studio-field textarea:focus {
  border-color: #a091ff;
}

.studio-modern .studio-field input::file-selector-button {
  padding: 9px 13px;
  margin-right: 10px;
  background: #3b4d80;
  color: #e5ebff;
  border: 0;
  border-radius: 7px;
  cursor: pointer;
}

.studio-field textarea {
  resize: vertical;
}

.studio-switch-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-direction: row;
  gap: 12px;
  padding: 15px;
  background: #0d1930;
  border: 1px solid #8197cc2e;
  border-radius: 11px;
}

.studio-modern .studio-switch {
  appearance: none;
  -webkit-appearance: none;
  width: 43px;
  min-width: 43px;
  height: 24px;
  position: relative;
  padding: 0;
  margin: 0;
  border: 0;
  border-radius: 20px;
  background: #40516f;
  cursor: pointer;
  transition: .2s ease;
}

.studio-switch::before {
  content: '';
  position: absolute;
  width: 16px;
  height: 16px;
  left: 4px;
  top: 4px;
  border-radius: 50%;
  background: white;
  transition: .2s ease;
}

.studio-modern .studio-switch:checked {
  background: linear-gradient(
    110deg,#4e75ef,#855ce7
  );
}

.studio-switch:checked::before {
  transform: translateX(19px);
}

.studio-switch:disabled {
  opacity: .5;
  cursor: not-allowed;
}

.studio-editor-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 10px;
  border-top: 1px solid #8197cc29;
  margin-top: 23px;
  padding-top: 20px;
}

.studio-modern fieldset {
  min-width: 0;
  border: 0;
  margin: 0;
  padding: 0;
}

.studio-viewer-details {
  margin: 14px 0;
  padding: 12px;
  border: 1px solid #8197cc25;
  border-radius: 10px;
  background: #0c1930;
}

.studio-viewer-details summary {
  color: #b5c6ef;
  font-size: 12px;
  cursor: pointer;
}

.studio-viewer-details .studio-editor {
  margin: 12px 0 0;
  padding: 13px;
}

.studio-viewer-details .studio-fields {
  grid-template-columns: minmax(0,1fr);
}

/* MESSAGES */

.studio-message {
  padding: 14px 17px;
  margin-bottom: 18px;
  border: 1px solid #8197cc40;
  border-radius: 11px;
  color: #bed0f7;
  background: #7798d615;
  font-size: 12px;
  line-height: 1.7;
}

.studio-message.success {
  color: #a1f1ce;
  border-color: #35c99550;
  background: #26b98115;
}

.studio-message.error {
  color: #ffc1cc;
  border-color: #f0718a50;
  background: #e95c7915;
}

.studio-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 220px;
  padding: 25px;
  color: #9fb2d6;
  background: #0c193080;
  border: 1px dashed #8197cc40;
  border-radius: 13px;
  text-align: center;
  font-size: 13px;
}

.studio-empty strong {
  color: #e3ebff;
  font-size: 16px;
}

.studio-spinner {
  width: 22px;
  height: 22px;
  border: 2px solid #ffffff25;
  border-top-color: #b2a3ff;
  border-radius: 50%;
  animation: studio-spin .8s linear infinite;
}

@keyframes studio-spin {
  to { transform: rotate(360deg); }
}

.studio-pagination {
  padding-top: 20px;
}

.studio-modern button:focus-visible,
.studio-modern input:focus-visible,
.studio-modern a:focus-visible,
.studio-modern select:focus-visible {
  outline: 2px solid #b2a3ff;
  outline-offset: 3px;
}

@media(max-width:1100px) {
  .studio-stats {
    grid-template-columns: repeat(2,minmax(0,1fr));
  }
}

@media(max-width:650px) {
  .studio-header,
  .studio-panel,
  .studio-editor {
    padding: 15px;
    border-radius: 14px;
  }

  .studio-header h2 {
    font-size: 21px;
  }

  .studio-stats {
    gap: 9px;
  }

  .studio-stat {
    padding: 12px;
    gap: 9px;
  }

  .studio-stat-icon {
    width: 36px;
    height: 36px;
  }

  .studio-stat strong {
    font-size: 21px;
  }

  .studio-stat span {
    font-size: 10px;
  }

  .studio-fields {
    grid-template-columns: minmax(0,1fr);
  }

  .studio-game-grid {
    grid-template-columns: repeat(2,minmax(0,1fr));
    gap: 10px;
  }

  .studio-art {
    height: 110px;
  }

  .studio-game-body {
    padding: 11px;
  }

  .studio-game-body h3 {
    font-size: 13px;
  }

  .studio-card-actions {
    flex-wrap: wrap;
  }

  .studio-toolbar select {
    flex: 1;
  }
}

@media(max-width:380px) {
  .studio-game-grid {
    grid-template-columns: 1fr;
  }
}

@media(prefers-reduced-motion:reduce) {
  .studio-modern * {
    transition: none !important;
  }
}
`;

function Icon({ name, size = 20 }) {
  const paths = {
    game: (
      <>
        <path d="M6 6h12l4 13h-5l-3-4h-4l-3 4H2z"/>
        <path d="M6 10h5M8.5 7.5v5M16 10h1M19 13h1"/>
      </>
    ),

    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1"/>
        <rect x="14" y="3" width="7" height="7" rx="1"/>
        <rect x="3" y="14" width="7" height="7" rx="1"/>
        <rect x="14" y="14" width="7" height="7" rx="1"/>
      </>
    ),

    check: (
      <>
        <circle cx="12" cy="12" r="9"/>
        <path d="m8 12 3 3 5-6"/>
      </>
    ),

    pause: (
      <>
        <circle cx="12" cy="12" r="9"/>
        <path d="M10 8v8M14 8v8"/>
      </>
    ),

    tool: (
      <path d="M14 6a5 5 0 0 0-7 6L3 17l4 4 5-5a5 5 0 0 0 6-7l-3 3-3-3z"/>
    ),

    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5"/>
        <path d="m16 16 5 5"/>
      </>
    ),

    plus: <path d="M12 5v14M5 12h14"/>,

    refresh: (
      <>
        <path d="M20 10a8 8 0 1 0-1 7M20 3v7h-7"/>
      </>
    ),

    edit: (
      <>
        <path d="m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z"/>
      </>
    ),

    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/>
        <circle cx="12" cy="12" r="3"/>
      </>
    ),

    external: (
      <>
        <path d="M14 3h7v7M21 3l-11 11"/>
        <path d="M10 5H4v15h15v-6"/>
      </>
    ),

    close: <path d="m6 6 12 12M18 6 6 18"/>,

    save: (
      <>
        <path d="M4 3h13l4 4v14H3V3z"/>
        <path d="M7 3v7h10V3M7 21v-7h10v7"/>
      </>
    )
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.grid}
    </svg>
  );
}

function Stat({ label, value, icon, color }) {
  return (
    <div className="studio-stat">
      <div className={'studio-stat-icon ' + (color || '')}>
        <Icon name={icon} size={23}/>
      </div>

      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

function Status({ value }) {
  return (
    <span className={'studio-status ' + value}>
      {value}
    </span>
  );
}

function Artwork({ row, category }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [row.image_url]);

  const url = row.image_url;

  const safeImage =
    typeof url === 'string' &&
    (
      url.startsWith('https://') ||
      url.startsWith('/api/games/media/')
    );

  return (
    <div className="studio-art">

      {safeImage && !failed ? (
        <img
          src={url}
          alt={row.title || row.name || 'Artwork'}
          loading="lazy"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="studio-art-fallback">
          <Icon
            name={category ? 'grid' : 'game'}
            size={48}
          />
          <span>
            {row.code || 'No artwork'}
          </span>
        </div>
      )}

      <div className="studio-art-status">
        <Status
          value={
            row.status ||
            (Number(row.is_active)
              ? 'visible'
              : 'hidden')
          }
        />
      </div>

    </div>
  );
}

function Editor({
  table,
  data,
  item,
  onSave,
  onCancel,
  busy,
  readOnly = false
}) {
  const [uploading, setUploading] = useState(false);

  const [draft, set] = useState(() =>
    table === 'games' && !item.id
      ? {
          ...item,
          category_id:
            data.game_categories?.[0]?.id || 0
        }
      : { ...item }
  );

  const disabled = busy || readOnly;

  function field(key) {
    const label =
      key === 'image_url' && table === 'banners'
        ? 'Banner image'
        : key === 'code' && draft.type === 'promo'
          ? 'Gift code'
          : labels[key] || key;

    const update = value => {
      if (disabled) return;

      set(prev => ({
        ...prev,
        [key]: value
      }));
    };

    const value = draft[key] ?? '';

    const lists = {
      link_url: [
        '/',
        '/activity',
        '/promotion',
        '/account',
        '/wallet',
        '/game/wingo',
        '/game/k3',
        '/game/5d',
        '/game/trx'
      ],

      type:
        item.type === 'referral'
          ? ['referral']
          : ['daily', 'weekly', 'welcome', 'promo'],

      status: [
        'active',
        'disabled',
        'maintenance'
      ],

      category_id:
        data.game_categories?.map(c => c.id) || []
    };

    const isSwitch =
      key.startsWith('is_') ||
      key === 'featured';

    let control;

    if (key === 'image_url') {
      control = (
        <Picture
          local={table === 'banners'}
          onBusy={setUploading}
          required={table === 'banners'}
          value={value}
          onChange={url => update(url || null)}
        />
      );

    } else if (isSwitch) {
      control = (
        <input
          type="checkbox"
          className="studio-switch"
          checked={Boolean(Number(value))}
          onChange={e => update(+e.target.checked)}
        />
      );

    } else if (
      key.endsWith('_at') ||
      key.startsWith('valid_')
    ) {
      control = (
        <input
          type="datetime-local"
          step="1"
          value={localTime(value)}
          onChange={e =>
            update(fromInputIST(e.target.value))
          }
        />
      );

    } else if (
      ['description', 'body'].includes(key)
    ) {
      control = (
        <textarea
          required
          rows="3"
          value={value}
          onChange={e => update(e.target.value)}
        />
      );

    } else if (lists[key]) {
      control = (
        <select
          value={value}
          disabled={!!item.id && key === 'type'}
          onChange={e =>
            update(
              key === 'category_id'
                ? +e.target.value
                : e.target.value
            )
          }
        >
          {key === 'category_id' &&
            !lists[key].length && (
              <option value="0">
                No categories available
              </option>
            )}

          {lists[key].map(v => (
            <option key={v} value={v}>
              {key === 'category_id'
                ? data.game_categories.find(
                    c => c.id === v
                  )?.name
                : v}
            </option>
          ))}
        </select>
      );

    } else {
      const numeric =
        ['amount', 'sort_order'].includes(key);

      control = (
        <input
          type={numeric ? 'number' : 'text'}
          value={value}
          required
          min={key === 'amount' ? 1 : 0}
          max={10000}
          disabled={!!item.id && key === 'code'}
          onChange={e =>
            update(
              numeric && e.target.value !== ''
                ? +e.target.value
                : e.target.value
            )
          }
        />
      );
    }

    return (
      <label
        key={key}
        className={
          'studio-field' +
          (isSwitch ? ' studio-switch-field' : '') +
          (
            ['image_url','body','description']
              .includes(key)
              ? ' full'
              : ''
          )
        }
      >
        {label}
        {control}
      </label>
    );
  }

  const entityName =
    table === 'games'
      ? 'Game'
      : table === 'game_categories'
        ? 'Category'
        : 'Record';

  return (
    <form
      className="studio-editor"
      onSubmit={e => {
        e.preventDefault();

        if (
          readOnly ||
          busy ||
          uploading ||
          !onSave
        ) return;

        const payload = Object.fromEntries(
          Object.keys(forms[table]).map(
            k => [k, draft[k]]
          )
        );

        onSave({
          ...payload,
          id: item.id
        });
      }}
    >

      <div className="studio-editor-header">

        <div>
          <h3>
            {readOnly
              ? 'View ' + entityName
              : item.id
                ? 'Edit ' + entityName
                : 'Add New ' + entityName}
          </h3>

          <p>
            {readOnly
              ? 'Read-only configuration'
              : 'Manage configuration and display settings.'}
          </p>
        </div>

        {!readOnly && (
          <button
            type="button"
            className="studio-btn"
            disabled={busy}
            onClick={onCancel}
            aria-label="Close editor"
          >
            <Icon name="close" size={16}/>
          </button>
        )}

      </div>

      <fieldset
        disabled={disabled}
        className="write-controls"
      >
        <div className="studio-fields">
          {Object.keys(forms[table]).map(field)}
        </div>

        {draft.type === 'referral' && (
          <p className="studio-message">
            Amount changes apply to new referrals.
            Disabling pauses new rewards and claims.
          </p>
        )}
      </fieldset>

      <div className="studio-editor-footer">

        <button
          type="button"
          className="studio-btn"
          disabled={busy || readOnly}
          onClick={onCancel}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="studio-btn primary"
          disabled={disabled || uploading}
        >
          {busy || uploading ? (
            <>
              <span className="studio-spinner"/>
              {uploading ? 'Uploading…' : 'Saving…'}
            </>
          ) : (
            <>
              <Icon name="save" size={17}/>
              Save Changes
            </>
          )}
        </button>

      </div>

    </form>
  );
}

function GameCard({
  row,
  data,
  table,
  readOnly,
  onEdit
}) {
  const category = table === 'game_categories';

  const categoryName =
    data.game_categories?.find(
      c => String(c.id) === String(row.category_id)
    )?.name || 'Unassigned';

  const playerOrigin =
    import.meta.env.VITE_PLAYER_ORIGIN ||
    (
      import.meta.env.DEV && ['localhost','127.0.0.1'].includes(
        location.hostname
      )
        ? location.protocol +
          '//' +
          location.hostname +
          ':5173'
        : ''
    );

  return (
    <article className="studio-game-card">

      <Artwork row={row} category={category}/>

      <div className="studio-game-body">

        <h3>
          {row.title || row.name || 'Untitled'}
        </h3>

        <div className="studio-game-code">
          Code: {row.code || '—'}
        </div>

        {!category && (
          <div className="studio-tags">

            <span className="studio-tag">
              {categoryName}
            </span>

            {!!Number(row.featured) && (
              <span className="studio-tag gold">
                Featured
              </span>
            )}

            {!!Number(row.is_new) && (
              <span className="studio-tag purple">
                New
              </span>
            )}

            {!!Number(row.is_popular) && (
              <span className="studio-tag gold">
                Popular
              </span>
            )}

          </div>
        )}

        <div className="studio-game-meta">
          <span>Display order</span>
          <strong>{row.sort_order ?? 0}</strong>
        </div>

        {category && Array.isArray(data.games) && (
          <div className="studio-game-meta">
            <span>Total games</span>

            <strong>
              {data.games.filter(
                g =>
                  String(g.category_id) ===
                  String(row.id)
              ).length}
            </strong>
          </div>
        )}

        <div className="studio-card-actions">

          <button
            type="button"
            className="studio-btn"
            disabled={readOnly}
            onClick={() => onEdit(row)}
          >
            <Icon name="edit" size={15}/>
            Edit {category ? 'Category' : 'Game'}
          </button>

          {!category &&
            row.status === 'active' &&
            playerOrigin && (
              <a
                className="studio-btn"
                href={
                  playerOrigin.replace(/\/$/, '') +
                  '/game/' +
                  encodeURIComponent(row.code)
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="external" size={15}/>
                Open demo
              </a>
            )}

        </div>

        {readOnly && (
          <details className="studio-viewer-details">
            <summary>View settings</summary>

            <Editor
              table={table}
              data={data}
              item={row}
              busy={false}
              readOnly
            />
          </details>
        )}

      </div>

    </article>
  );
}

export default function Content(props) {
  return (
    <ContentPage
      key={props.table}
      {...props}
    />
  );
}

function ContentPage({
  table,
  readOnly = false
}) {
  const [data, setData] = useState(null);
  const [draft, edit] = useState(null);
  const [busy, wait] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, say] = useState(null);

  const [version, bump] = useState(0);
  const [q, search] = useState('');
  const [filter, setFilter] = useState('');
  const [categoryFilter, setCategoryFilter] =
    useState('');

  const [page, setPage] = useState(1);

  const form = forms[table];

  const isGames = table === 'games';
  const isCategories = table === 'game_categories';
  const isStudio = isGames || isCategories;

  useEffect(() => {
    let live = true;

    setLoading(true);

    api('/content?table=' + table)
      .then(d => {
        if (live) setData(d);
      })
      .catch(e => {
        if (live) {
          say({
            text: e.message,
            type: 'error'
          });
        }
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [version, table]);

  const records = data?.[table] || [];

  const rows = records.filter(r => {
    const matchSearch = Object.values(r)
      .join(' ')
      .toLowerCase()
      .includes(q.trim().toLowerCase());

    const status = isCategories
      ? Number(r.is_active)
        ? 'visible'
        : 'hidden'
      : r.status;

    const matchStatus =
      !filter || status === filter;

    const matchCategory =
      !isGames ||
      !categoryFilter ||
      String(r.category_id) === categoryFilter;

    return (
      matchSearch &&
      matchStatus &&
      matchCategory
    );
  });

  const limit = 15;

  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(rows.length / limit))
  );

  const visibleRows = rows.slice(
    (currentPage - 1) * limit,
    currentPage * limit
  );

  function refresh() {
    if (busy || loading) return;

    say(null);
    bump(v => v + 1);
  }

  function openEditor(item) {
    if (readOnly || busy) return;

    edit({ ...item });
    say(null);
  }

  async function save(body) {
    if (readOnly || busy) return;

    try {
      wait(true);
      say(null);

      await api('/content/' + table, {
        method:
          table === 'support'
            ? 'POST'
            : 'PUT',

        body: JSON.stringify(body)
      });

      say({
        text:
          table === 'support'
            ? 'Reply sent successfully.'
            : 'Changes saved successfully.',
        type: 'success'
      });

      edit(null);
      bump(v => v + 1);

    } catch (e) {
      say({
        text: e.message || 'Unable to save changes.',
        type: 'error'
      });

    } finally {
      wait(false);
    }
  }

  const activeCount = records.filter(
    r => r.status === 'active'
  ).length;

  const disabledCount = records.filter(
    r => r.status === 'disabled'
  ).length;

  const maintenanceCount = records.filter(
    r => r.status === 'maintenance'
  ).length;

  const visibleCount = records.filter(
    r => Number(r.is_active)
  ).length;

  const title = isGames
    ? 'Game Management'
    : isCategories
      ? 'Game Categories'
      : table === 'banners'
        ? 'Scheduled Banners'
        : table.replace(/_/g, ' ');

  return (
    <section className="studio-modern">

      <style>{css}</style>

      {table === 'banners' && (
        <HomeArt readOnly={readOnly}/>
      )}

      <div className="studio-header">

        <div>
          <div className="studio-kicker">
            {isStudio
              ? 'GAME STUDIO / MANAGEMENT'
              : 'ADMINISTRATION / CONTENT'}
          </div>

          <h2>{title}</h2>

          <p>
            {isGames
              ? 'Manage your game catalogue, artwork and availability.'
              : isCategories
                ? 'Organize game categories and display settings.'
                : 'Manage content and configuration.'}
          </p>
        </div>

        <div className="studio-header-actions">

          <button
            type="button"
            className="studio-btn"
            disabled={loading || busy}
            onClick={refresh}
          >
            <Icon name="refresh" size={16}/>
            Refresh
          </button>

          {form && (
            <button
              type="button"
              className="studio-btn primary"
              disabled={
                readOnly ||
                !data ||
                busy ||
                loading
              }
              onClick={() => openEditor(form)}
            >
              <Icon name="plus" size={17}/>

              {isGames
                ? 'Add Game'
                : isCategories
                  ? 'Add Category'
                  : table === 'banners'
                    ? 'Add Scheduled Banner'
                    : 'Add Record'}
            </button>
          )}

        </div>

      </div>

      {readOnly && (
        <div className="studio-message">
          <Icon name="eye" size={16}/>
          {' '}Viewer Mode — You can view records
          and settings, but changes are restricted.
        </div>
      )}

      {msg && (
        <div
          className={'studio-message ' + msg.type}
          role={
            msg.type === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {msg.text}
        </div>
      )}

      {isGames && (
        <div className="studio-stats">

          <Stat
            label="Total Games"
            value={data ? records.length : '—'}
            icon="game"
          />

          <Stat
            label="Active Games"
            value={data ? activeCount : '—'}
            icon="check"
            color="green"
          />

          <Stat
            label="Disabled Games"
            value={data ? disabledCount : '—'}
            icon="pause"
            color="orange"
          />

          <Stat
            label="Maintenance"
            value={data ? maintenanceCount : '—'}
            icon="tool"
            color="blue"
          />

        </div>
      )}

      {isCategories && (
        <div className="studio-stats">

          <Stat
            label="Total Categories"
            value={data ? records.length : '—'}
            icon="grid"
          />

          <Stat
            label="Visible Categories"
            value={data ? visibleCount : '—'}
            icon="check"
            color="green"
          />

          <Stat
            label="Hidden Categories"
            value={
              data
                ? records.length - visibleCount
                : '—'
            }
            icon="pause"
            color="orange"
          />

          <Stat
            label="Games"
            value={
              Array.isArray(data?.games)
                ? data.games.length
                : '—'
            }
            icon="game"
            color="blue"
          />

        </div>
      )}

      {readOnly && form && data && (
        <details className="studio-viewer-details">
          <summary>View creation form</summary>

          <Editor
            table={table}
            data={data}
            item={form}
            busy={false}
            readOnly
          />
        </details>
      )}

      {draft && data && !readOnly ? (
        <Editor
          key={draft.id || 'new'}
          table={table}
          data={data}
          item={draft}
          onSave={save}
          onCancel={() => edit(null)}
          busy={busy}
        />
      ) : (
        <div className="studio-panel">

          <div className="studio-toolbar">

            <div className="studio-search">
              <Icon name="search" size={18}/>

              <input
                aria-label="Search records"
                placeholder={
                  isGames
                    ? 'Search games...'
                    : isCategories
                      ? 'Search categories...'
                      : 'Search records...'
                }
                value={q}
                onChange={e => {
                  search(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {isGames && (
              <select
                aria-label="Game category"
                value={categoryFilter}
                onChange={e => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">
                  All categories
                </option>

                {(data?.game_categories || []).map(
                  c => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  )
                )}
              </select>
            )}

            {isStudio && (
              <select
                aria-label="Filter status"
                value={filter}
                onChange={e => {
                  setFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">
                  All statuses
                </option>

                {isGames ? (
                  <>
                    <option value="active">
                      Active
                    </option>

                    <option value="disabled">
                      Disabled
                    </option>

                    <option value="maintenance">
                      Maintenance
                    </option>
                  </>
                ) : (
                  <>
                    <option value="visible">
                      Visible
                    </option>

                    <option value="hidden">
                      Hidden
                    </option>
                  </>
                )}
              </select>
            )}

            {(q || filter || categoryFilter) && (
              <button
                type="button"
                className="studio-btn"
                onClick={() => {
                  search('');
                  setFilter('');
                  setCategoryFilter('');
                  setPage(1);
                }}
              >
                <Icon name="close" size={15}/>
                Clear
              </button>
            )}

          </div>

          {loading && (
            <div
              className="studio-empty"
              role="status"
            >
              <span className="studio-spinner"/>
              Loading records…
            </div>
          )}

          {!loading && !data && (
            <div className="studio-empty">
              <strong>Unable to load records</strong>

              <button
                type="button"
                className="studio-btn"
                onClick={refresh}
              >
                <Icon name="refresh" size={16}/>
                Retry
              </button>
            </div>
          )}

          {!loading && data && (
            <>

              <div className="studio-result-count">
                Showing {rows.length} of{' '}
                {records.length} records
              </div>

              {!rows.length && (
                <div className="studio-empty">

                  <Icon name="search" size={35}/>

                  <strong>
                    No matching records
                  </strong>

                  <span>
                    Try a different search or filter.
                  </span>

                </div>
              )}

              {isStudio ? (
                <div className="studio-game-grid">

                  {visibleRows.map((row, i) => (
                    <GameCard
                      key={row.id || i}
                      row={row}
                      data={data}
                      table={table}
                      readOnly={readOnly}
                      onEdit={openEditor}
                    />
                  ))}

                </div>
              ) : (
                <div className="studio-list">

                  {visibleRows.map((row, i) => (
                    <div
                      className="studio-list-row"
                      key={row.id || i}
                    >

                      <div className="studio-list-main">

                        {form ? (
                          <>
                            {row.image_url?.startsWith(
                              '/api/games/media/'
                            ) && (
                              <img
                                className="admin-thumb"
                                src={row.image_url}
                                alt=""
                              />
                            )}

                            <strong>
                              {row.name ||
                                row.title ||
                                'Banner #' + row.id}
                            </strong>

                            <small>
                              {[
                                row.code,
                                row.status ??
                                  (
                                    Number(row.is_active)
                                      ? 'Visible'
                                      : 'Hidden'
                                  ),
                                row.body,
                                row.link_url
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </small>
                          </>
                        ) : (
                          <>
                            <strong>
                              {row.public_id ||
                                row.actor_type +
                                ' #' +
                                (row.actor_id || '—')}
                            </strong>

                            <small>
                              {row.legacy_draw
                                ? 'Draw · '
                                : ''}

                              {when(row.created_at)}
                            </small>

                            <small>
                              {row.body ||
                                row.action ||
                                row.game ||
                                (
                                  row.success
                                    ? 'Logged in'
                                    : 'Failed login'
                                )}

                              {row.entity_id
                                ? ' · #' + row.entity_id
                                : ''}
                            </small>
                          </>
                        )}

                      </div>

                      {form && (
                        <button
                          type="button"
                          className="studio-btn"
                          disabled={readOnly}
                          onClick={() => openEditor(row)}
                        >
                          <Icon name="edit" size={15}/>
                          Edit
                        </button>
                      )}

                      {readOnly && form && (
                        <details className="studio-viewer-details">
                          <summary>View settings</summary>

                          <Editor
                            table={table}
                            data={data}
                            item={row}
                            busy={false}
                            readOnly
                          />
                        </details>
                      )}

                      {table === 'support' && (
                        row.answered
                          ? 'Answered'
                          : data.canReply
                            ? (
                              <button
                                type="button"
                                className="studio-btn"
                                disabled={busy || readOnly}
                                onClick={() => {
                                  if (readOnly) return;

                                  const body = prompt(
                                    'Reply to member ' +
                                    row.public_id
                                  );

                                  if (body?.trim()) {
                                    save({
                                      ticket: row.id,
                                      body
                                    });
                                  }
                                }}
                              >
                                Reply
                              </button>
                            )
                            : 'Open'
                      )}

                    </div>
                  ))}

                </div>
              )}

              {rows.length > 0 && (
                <div className="studio-pagination">
                  <Pager
                    page={currentPage}
                    set={setPage}
                    total={rows.length}
                    limit={limit}
                  />
                </div>
              )}

            </>
          )}

        </div>
      )}

    </section>
  );
}
