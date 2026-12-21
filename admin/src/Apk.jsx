
import { useRef, useState } from 'react';
import { api } from './api';
import { useApi, Load } from './Users';
import { when } from '../../shared/ist.mjs';

const MAX_SIZE = 104857600;

const css = `
.apk-modern {
  width: 100%;
  min-width: 0;
  color: #eef3ff;
  font-family: Inter, system-ui, sans-serif;
}

.apk-modern * {
  box-sizing: border-box;
}

.apk-modern button,
.apk-modern input {
  font: inherit;
}

.apk-kicker {
  color: #aaa0ff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 1.7px;
  margin-bottom: 8px;
}

.apk-heading {
  margin-bottom: 24px;
}

.apk-heading h2 {
  margin: 0;
  font-size: 27px;
  font-weight: 800;
  letter-spacing: -.7px;
  color: #f5f7ff;
}

.apk-heading p {
  color: #91a5c9;
  font-size: 13px;
  line-height: 1.7;
  margin: 8px 0 0;
}

.apk-grid {
  display: grid;
  grid-template-columns: minmax(0,1.2fr) minmax(0,1fr);
  gap: 20px;
  align-items: start;
}

.apk-card {
  min-width: 0;
  background: linear-gradient(145deg,#192b49,#111d34);
  border: 1px solid #8199d52e;
  border-radius: 19px;
  padding: 23px;
  box-shadow: 0 12px 35px #050a1826;
}

.apk-card-header {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-bottom: 22px;
}

.apk-card-header > div:nth-child(2) {
  flex: 1;
  min-width: 0;
}

.apk-card-header h3 {
  color: #f1f5ff;
  font-size: 17px;
  font-weight: 750;
  margin: 0;
}

.apk-card-header p {
  color: #96a9cb;
  font-size: 12px;
  line-height: 1.6;
  margin: 5px 0 0;
  overflow-wrap: anywhere;
}

.apk-icon {
  width: 49px;
  height: 49px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: #7c73ec20;
  border: 1px solid #9b8cff40;
  color: #c0b5ff;
}

.apk-icon.green {
  background: #29c78d18;
  color: #66e5b0;
  border-color: #36c99240;
}

.apk-icon svg {
  width: 26px;
  height: 26px;
}

.apk-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border-radius: 30px;
  padding: 7px 11px;
  color: #76e6b7;
  background: #29c78d18;
  border: 1px solid #29c78d40;
  font-size: 10px;
  font-weight: 750;
  white-space: nowrap;
}

.apk-status::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 10px currentColor;
}

.apk-stats {
  display: grid;
  grid-template-columns: repeat(3,minmax(0,1fr));
  gap: 10px;
  margin: 20px 0;
}

.apk-stat {
  min-width: 0;
  background: #0c1930;
  border: 1px solid #6b82b32e;
  border-radius: 13px;
  padding: 17px 12px;
}

.apk-stat span {
  display: block;
  color: #91a5c9;
  font-size: 11px;
  margin-bottom: 9px;
}

.apk-stat strong {
  display: block;
  font-size: clamp(17px,2vw,23px);
  color: #f5f7ff;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.apk-detail {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 15px 0;
  border-bottom: 1px solid #8199d520;
  font-size: 12px;
}

.apk-detail span {
  color: #91a5c9;
}

.apk-detail strong {
  color: #dce6ff;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.apk-hash {
  background: #0c1930;
  border: 1px solid #7187b533;
  border-radius: 12px;
  padding: 13px;
  margin: 18px 0;
}

.apk-hash-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  color: #a9badd;
  font-size: 11px;
  font-weight: 650;
}

.apk-hash code {
  display: block;
  color: #a9b9db;
  font-size: 11px;
  line-height: 1.8;
  overflow-wrap: anywhere;
  white-space: normal;
}

.apk-modern .apk-copy {
  padding: 6px 10px;
  border: 1px solid #8197d040;
  border-radius: 7px;
  background: #24375b;
  color: #d8e4ff;
  font-size: 11px;
  cursor: pointer;
}

.apk-modern .apk-download {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  width: 100%;
  min-height: 46px;
  border: 1px solid #35d29d45;
  border-radius: 11px;
  background: linear-gradient(110deg,#146b50,#218565);
  color: #e1fff1;
  font-size: 13px;
  font-weight: 750;
  text-decoration: none;
  transition: .2s ease;
}

.apk-download:hover {
  filter: brightness(1.15);
}

.apk-modern .apk-fieldset {
  min-width: 0;
  border: 0;
  margin: 0;
  padding: 0;
}

.apk-drop {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 12px;
  min-height: 230px;
  padding: 25px 15px;
  border: 2px dashed #747dc366;
  border-radius: 16px;
  background: linear-gradient(
    135deg,#6474ed0d,#9c62ef0c
  );
  transition: .2s ease;
  cursor: pointer;
}

.apk-drop:hover,
.apk-drop.dragging {
  background: #7d70ed18;
  border-color: #ad9aff;
}

.apk-drop.disabled {
  opacity: .55;
  cursor: not-allowed;
}

.apk-upload-icon {
  display: grid;
  place-items: center;
  width: 62px;
  height: 62px;
  border-radius: 18px;
  background: #8073ed25;
  border: 1px solid #9b8bff40;
  color: #c2b4ff;
}

.apk-upload-icon svg {
  width: 32px;
  height: 32px;
}

.apk-drop strong {
  color: #f1f4ff;
  font-size: 15px;
}

.apk-drop small {
  color: #91a5c9;
  font-size: 11px;
  line-height: 1.7;
}

.apk-browse {
  display: inline-block;
  padding: 9px 17px;
  border: 1px solid #8b8ee94d;
  border-radius: 9px;
  background: #293d66;
  color: #e0e6ff;
  font-size: 12px;
  font-weight: 650;
}

.apk-modern .apk-file-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.apk-file-input:disabled {
  cursor: not-allowed;
}

.apk-drop:focus-within {
  outline: 2px solid #b2a5ff;
  outline-offset: 3px;
}

.apk-selected {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px;
  margin-top: 15px;
  border: 1px solid #36c99240;
  background: #26b98110;
  border-radius: 12px;
}

.apk-selected > div:nth-child(2) {
  flex: 1;
  min-width: 0;
}

.apk-selected strong {
  display: block;
  color: #ddf9ee;
  font-size: 12px;
  overflow-wrap: anywhere;
}

.apk-selected small {
  display: block;
  margin-top: 5px;
  color: #80bba7;
  font-size: 11px;
}

.apk-modern .apk-remove {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: 1px solid #f1768b35;
  background: #e95c7918;
  color: #ff9fb1;
  border-radius: 8px;
  cursor: pointer;
  flex-shrink: 0;
}

.apk-modern .apk-publish {
  width: 100%;
  min-height: 47px;
  margin-top: 18px;
  padding: 12px 16px;
  border: 1px solid #a79aff40;
  border-radius: 11px;
  background: linear-gradient(110deg,#4e75ef,#855ce7);
  color: white;
  font-size: 13px;
  font-weight: 750;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  cursor: pointer;
  box-shadow: 0 7px 20px #6658df26;
  transition: .2s ease;
}

.apk-publish:hover:not(:disabled) {
  filter: brightness(1.13);
}

.apk-modern button:disabled,
.apk-fieldset:disabled .apk-publish {
  opacity: .45;
  cursor: not-allowed;
  box-shadow: none;
}

.apk-note {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 14px;
  border: 1px solid #7a91c430;
  background: #7798d60c;
  border-radius: 11px;
  margin-top: 17px;
  color: #a6b9db;
  font-size: 11px;
  line-height: 1.8;
}

.apk-note svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: #9cb6ef;
}

.apk-security {
  margin-top: 20px;
}

.apk-security-grid {
  display: grid;
  grid-template-columns: repeat(3,minmax(0,1fr));
  gap: 13px;
}

.apk-security-item {
  padding: 15px;
  border-radius: 12px;
  border: 1px solid #8199d525;
  background: #0c193080;
}

.apk-security-item strong {
  display: block;
  color: #e0e8ff;
  font-size: 12px;
  margin-bottom: 7px;
}

.apk-security-item p {
  color: #92a5c7;
  font-size: 11px;
  line-height: 1.7;
  margin: 0;
}

.apk-message {
  padding: 14px 17px;
  border-radius: 11px;
  font-size: 12px;
  line-height: 1.7;
  margin-bottom: 20px;
}

.apk-message.success {
  color: #a1f1ce;
  border: 1px solid #35c99550;
  background: #26b98115;
}

.apk-message.error {
  color: #ffc1cc;
  border: 1px solid #f0718a50;
  background: #e95c7915;
}

.apk-message.info {
  color: #c1d2f5;
  border: 1px solid #8199d540;
  background: #7798d615;
}

.apk-empty {
  padding: 35px 15px;
  color: #91a5c9;
  text-align: center;
  background: #0c193080;
  border: 1px dashed #8199d540;
  border-radius: 12px;
  font-size: 13px;
}

.apk-spinner {
  display: inline-block;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border: 2px solid #ffffff40;
  border-top-color: white;
  border-radius: 50%;
  animation: apk-spin .75s linear infinite;
}

@keyframes apk-spin {
  to { transform: rotate(360deg); }
}

@media(max-width:1100px) {
  .apk-grid {
    grid-template-columns: 1fr;
  }
}

@media(max-width:650px) {
  .apk-card {
    padding: 16px;
    border-radius: 15px;
  }

  .apk-stats {
    gap: 7px;
  }

  .apk-stat {
    padding: 13px 9px;
  }

  .apk-stat strong {
    font-size: 17px;
  }

  .apk-security-grid {
    grid-template-columns: 1fr;
  }

  .apk-card-header {
    flex-wrap: wrap;
  }

  .apk-heading h2 {
    font-size: 23px;
  }
}
`;

function Icon({ name, size = 20 }) {
  const paths = {
    android: (
      <>
        <path d="M6 10h12v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/>
        <path d="M6 10a6 6 0 0 1 12 0M8 3 6 1M16 3l2-2"/>
        <path d="M3 11v6M21 11v6M9 20v3M15 20v3"/>
        <path d="M9 7h.01M15 7h.01"/>
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5"/>
        <path d="M4 16v4h16v-4"/>
      </>
    ),
    cloud: (
      <>
        <path d="M7 18H5a4 4 0 0 1-1-7.9A7 7 0 0 1 17.5 8a5 5 0 0 1 1.5 10h-2"/>
        <path d="M12 21V12m-4 4 4-4 4 4"/>
      </>
    ),
    download: (
      <>
        <path d="M12 3v13m-5-5 5 5 5-5"/>
        <path d="M4 17v4h16v-4"/>
      </>
    ),
    shield: (
      <>
        <path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6z"/>
        <path d="m8 12 3 3 5-6"/>
      </>
    ),
    file: (
      <>
        <path d="M5 3h9l5 5v13H5z"/>
        <path d="M14 3v6h5M8 13h8M8 17h6"/>
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18"/>,
    copy: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2"/>
        <path d="M16 8V4H4v12h4"/>
      </>
    ),
    check: <path d="m5 12 4 4L19 6"/>,
    eye: (
      <>
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/>
        <circle cx="12" cy="12" r="3"/>
      </>
    ),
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
      {paths[name]}
    </svg>
  );
}

function formatSize(bytes) {
  return (Number(bytes || 0) / 1048576).toFixed(2) + ' MB';
}

export default function Apk({ readOnly = false }) {
  const state = useApi('/apk');

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  const fileRef = useRef(null);
  const busyRef = useRef(false);

  const current = state.data?.release;

  const disabled =
    readOnly || busy || !state.data;

  function say(text, type = 'info') {
    setNotice({ text, type });
  }

  function validFile(file) {
    return Boolean(
      file &&
      file.name.toLowerCase().endsWith('.apk') &&
      file.size > 0 &&
      file.size <= MAX_SIZE
    );
  }

  function selectFile(file) {
    if (disabled) return;

    setNotice(null);

    if (!file) {
      setSelected(null);
      return;
    }

    if (!validFile(file)) {
      setSelected(null);

      if (fileRef.current) {
        fileRef.current.value = '';
      }

      say(
        'Choose a valid signed APK up to 100 MB.',
        'error'
      );

      return;
    }

    setSelected(file);
  }

  function removeFile() {
    if (disabled) return;

    setSelected(null);
    setNotice(null);

    if (fileRef.current) {
      fileRef.current.value = '';
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);

    if (disabled) return;

    const file = e.dataTransfer.files?.[0];

    if (fileRef.current) {
      fileRef.current.value = '';
    }

    selectFile(file);
  }

  async function copyHash() {
    if (!current?.hash) return;

    try {
      await navigator.clipboard.writeText(
        current.hash
      );

      setCopied(true);
    } catch {
      say(
        'Unable to copy automatically. Select the hash and copy it manually.',
        'error'
      );
    }
  }

  async function publish(e) {
    e.preventDefault();

    if (
      readOnly ||
      busyRef.current ||
      !state.data
    ) return;

    const file = selected;

    if (!validFile(file)) {
      say(
        'Choose a signed APK up to 100 MB.',
        'error'
      );
      return;
    }

    const confirmed = window.confirm(
      'Publish ' +
      file.name +
      ' for everyone using the Home download button?'
    );

    if (!confirmed) return;

    busyRef.current = true;

    try {
      setBusy(true);
      setNotice(null);

      await api('/apk', {
        method: 'PUT',
        body: file,
        signal: AbortSignal.timeout(300000),
      });

      setSelected(null);
      setCopied(false);

      if (fileRef.current) {
        fileRef.current.value = '';
      }

      say(
        'APK published successfully. The Home download is ready.',
        'success'
      );

      try {
        await state.reload();
      } catch {
        say(
          'APK published. Refresh the page to view the latest release details.',
          'info'
        );
      }

    } catch (error) {
      say(
        error.message || 'Unable to publish APK.',
        'error'
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="apk-modern">

      <style>{css}</style>

      <div className="apk-heading">
        <div className="apk-kicker">
          APPEARANCE / APP MANAGEMENT
        </div>

        <h2>Android APK Management</h2>

        <p>
          Manage your Android application,
          download the current APK and publish
          new releases.
        </p>
      </div>

      {readOnly && (
        <div className="apk-message info">
          <Icon name="eye" size={16} />
          {' '}Viewer Mode — Release information
          is visible, but publishing is restricted.
        </div>
      )}

      {notice && (
        <div
          className={
            'apk-message ' + notice.type
          }
          role={
            notice.type === 'error'
              ? 'alert'
              : 'status'
          }
        >
          {notice.type === 'success' && '✓ '}
          {notice.text}
        </div>
      )}

      <Load state={state} />

      <div className="apk-grid">

        {/* CURRENT RELEASE */}

        <div className="apk-card">

          <div className="apk-card-header">

            <div className="apk-icon green">
              <Icon name="android" />
            </div>

            <div>
              <h3>Current Release</h3>
              <p>
                {current?.packageName ||
                  'Android application'}
              </p>
            </div>

            {current && (
              <span className="apk-status">
                Published
              </span>
            )}

          </div>

          {state.data && (
            current ? (
              <>

                <div className="apk-stats">

                  <div className="apk-stat">
                    <span>App Version</span>
                    <strong>
                      {current.version}
                    </strong>
                  </div>

                  <div className="apk-stat">
                    <span>Build Number</span>
                    <strong>
                      {current.versionCode}
                    </strong>
                  </div>

                  <div className="apk-stat">
                    <span>APK Size</span>
                    <strong>
                      {formatSize(current.size)}
                    </strong>
                  </div>

                </div>

                <div className="apk-detail">
                  <span>Package Name</span>
                  <strong>
                    {current.packageName}
                  </strong>
                </div>

                <div className="apk-detail">
                  <span>Platform</span>
                  <strong>Android</strong>
                </div>

                <div className="apk-detail">
                  <span>Published Date</span>
                  <strong>
                    {when(current.publishedAt)} IST
                  </strong>
                </div>

                <div className="apk-detail">
                  <span>Release Type</span>
                  <strong>APK</strong>
                </div>

                <div className="apk-hash">

                  <div className="apk-hash-header">
                    <span>SHA-256 CHECKSUM</span>

                    <button
                      type="button"
                      className="apk-copy"
                      onClick={copyHash}
                      disabled={!current.hash}
                    >
                      <Icon
                        name={
                          copied ? 'check' : 'copy'
                        }
                        size={12}
                      />
                      {' '}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>

                  <code>
                    {current.hash || 'Not available'}
                  </code>

                </div>

                <a
                  className="apk-download"
                  href="/api/games/android.apk"
                  download
                >
                  <Icon name="download" size={18} />
                  Download Current APK
                </a>

              </>
            ) : (
              <div className="apk-empty">
                No APK published yet.
              </div>
            )
          )}

        </div>

        {/* UPLOAD NEW RELEASE */}

        <div className="apk-card">

          <div className="apk-card-header">

            <div className="apk-icon">
              <Icon name="upload" />
            </div>

            <div>
              <h3>Publish New Release</h3>
              <p>
                Upload a new signed Android APK.
              </p>
            </div>

          </div>

          <form onSubmit={publish}>

            <fieldset
              disabled={disabled}
              className="apk-fieldset"
            >

              <label
                className={
                  'apk-drop' +
                  (dragging ? ' dragging' : '') +
                  (disabled ? ' disabled' : '')
                }

                onDragOver={e => {
                  e.preventDefault();

                  if (!disabled) {
                    setDragging(true);
                  }
                }}

                onDragLeave={() => {
                  setDragging(false);
                }}

                onDrop={handleDrop}
              >

                <div className="apk-upload-icon">
                  <Icon name="cloud" />
                </div>

                <strong>
                  Drag & Drop APK Here
                </strong>

                <small>
                  Select your signed Android
                  release file.
                  <br />
                  APK format · Maximum 100 MB
                </small>

                <span className="apk-browse">
                  Browse APK File
                </span>

                <input
                  ref={fileRef}
                  type="file"
                  name="apk"
                  accept=".apk,application/vnd.android.package-archive"
                  className="apk-file-input"
                  aria-label="Choose Android APK file"
                  onChange={e => {
                    selectFile(
                      e.target.files?.[0]
                    );
                  }}
                />

              </label>

              {selected && (
                <div className="apk-selected">

                  <div className="apk-icon green">
                    <Icon name="file" />
                  </div>

                  <div>
                    <strong>
                      {selected.name}
                    </strong>

                    <small>
                      {formatSize(selected.size)}
                      {' · Ready to upload'}
                    </small>
                  </div>

                  <button
                    type="button"
                    className="apk-remove"
                    onClick={removeFile}
                    aria-label="Remove selected file"
                  >
                    <Icon name="close" size={15} />
                  </button>

                </div>
              )}

              <button
                type="submit"
                className="apk-publish"
                disabled={
                  disabled || !selected
                }
              >

                {busy ? (
                  <>
                    <span className="apk-spinner"/>
                    Uploading & Verifying…
                  </>
                ) : (
                  <>
                    <Icon name="upload" size={18}/>
                    Upload & Publish
                  </>
                )}

              </button>

            </fieldset>

          </form>

          <div className="apk-note">
            <Icon name="shield" size={18} />

            <span>
              Use the official signed release build.
              Updates must use the same package
              name and signing certificate.
              Publishing replaces the APK available
              through the Home download button.
            </span>
          </div>

        </div>

      </div>

      {/* SECURITY INFORMATION */}

      <div className="apk-card apk-security">

        <div className="apk-card-header">

          <div className="apk-icon green">
            <Icon name="shield" />
          </div>

          <div>
            <h3>Release Security</h3>
            <p>
              Important requirements for publishing
              Android application updates.
            </p>
          </div>

        </div>

        <div className="apk-security-grid">

          <div className="apk-security-item">
            <strong>Package Name</strong>
            <p>
              Keep the same application package
              name for future updates.
            </p>
          </div>

          <div className="apk-security-item">
            <strong>Signing Certificate</strong>
            <p>
              Sign new releases using the original
              application signing key.
            </p>
          </div>

          <div className="apk-security-item">
            <strong>Version Control</strong>
            <p>
              Increase the version code when
              publishing a new application update.
            </p>
          </div>

        </div>

      </div>

    </section>
  );
}
