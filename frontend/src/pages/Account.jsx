import {useLanguage} from '../Language';
import AccountHub from './AccountHub';
﻿
import useWallet from '../store/walletStore';
import { useSite } from '../components/Site';
import { useEffect, useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import {
  MemberPage, Avatar, Icon, Loading,
  useRemote, when, errorText
} from '../components/Member';
import AccountIcon from '../components/AccountIcon';
import AccountHistory from './AccountHistory';
import AccountNotifications from './AccountNotifications';
import AccountVip from './AccountVip';
import AccountWithdraw from './AccountWithdraw';
import { inputIST } from '../../../shared/ist.mjs';
import { changePassword, logout } from '../api/auth';
import client from '../api/client';
import useAuthStore from '../store/authStore';
import './Account.css';
import './AuthPages.css';

const LOTTERY_CODES = ['wingo', 'k3', '5d', 'trx', 'moto'];

const formatMoney = (value, locale = 'en-IN', unit = '₹') =>
  unit + Number(value || 0).toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const recordViews = [
  'Game history',
  'Transaction history',
  'Withdrawal history',
  'VIP',
  'Withdraw',
  'Notifications',
  'Feedback'
];

function FullScreenOptionView({ title, onClose, showHistory, children }) {
  const {t}=useLanguage();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [title]);

  return (
    <div
      className={
        recordViews.includes(title)
          ? 'ac-fullview ac-record-view'
          : 'ac-fullview'
      }
      role="region"
      aria-label={title}
    >
      <div className="ac-fullview-inner">
        <header className="ac-fullview-header">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="ac-fullview-back"
          >
            ‹
          </button>

          <h1 className="ac-fullview-title">
            {title === 'Game history'
              ? t('Game history')
              : title === 'Notifications'
                ? t('Notification')
                : t(title)}
          </h1>

          {title === 'Withdraw'
            ? (
              <button type="button" onClick={showHistory}>
                Withdrawal history
              </button>
            )
            : <span aria-hidden="true" />}
        </header>

        <div className="ac-fullview-body">
          {children}
        </div>
      </div>
    </div>
  );
}

function ARWallet() {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!loading) return;

    const timer = setTimeout(() => setLoading(false), 2000);
    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <button
      type="button"
      disabled={loading}
      aria-busy={loading}
      onClick={() => setLoading(true)}
    >
      {loading
        ? (
          <span
            className="ac-wallet-spinner"
            role="status"
            aria-label="Loading"
          />
        )
        : <AccountIcon name="wallet" size={30} />}

      <strong>ARWallet</strong>
    </button>
  );
}

function AccountForm({ view, user, done }) {
  const [avatar, setAvatar] = useState(
    Number(user.avatar_url?.split(':')[1]) || 1
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const f = Object.fromEntries(
      new FormData(e.currentTarget)
    );

    try {
      if (view === 'Edit profile') {
        const { data } = await client.patch('/club/profile', {
          nickname: f.nickname,
          avatar
        });

        useAuthStore.getState().setUser({
          ...user,
          ...data
        });

        done('Profile saved');
      } else if (view === 'Change password') {
        if (f.password !== f.confirm) {
          setError('Passwords must match.');
          return;
        }

        await changePassword(f.current, f.password);
        done('Password changed');
      } else {
        const { data } = await client.post('/club/support', {
          body: f.body
        });

        done(
          `Message #${data.id} sent. Replies appear in Notifications.`
        );
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="ac-form" onSubmit={save}>
      {view === 'Edit profile' ? (
        <>
          <div className="avatar-options">
            {[1, 2, 3, 4, 5, 6].map(n => (
              <button
                type="button"
                key={n}
                aria-pressed={avatar === n}
                onClick={() => setAvatar(n)}
              >
                <Avatar id={'club:' + n} />
              </button>
            ))}
          </div>

          <label>
            Nickname
            <input
              name="nickname"
              defaultValue={user.nickname || ''}
              minLength={2}
              maxLength={50}
              required
            />
          </label>
        </>
      ) : view === 'Change password' ? (
        <>
          <label>
            Current password
            <input
              name="current"
              type="password"
              required
            />
          </label>

          <label>
            New password
            <input
              name="password"
              type="password"
              minLength={6}
              maxLength={64}
              required
            />
          </label>

          <label>
            Confirm new password
            <input
              name="confirm"
              type="password"
              required
            />
          </label>
        </>
      ) : (
        <label>
          Message to support
          <textarea
            name="body"
            rows={5}
            minLength={4}
            maxLength={1000}
            placeholder="Do not include your password or OTP."
            required
          />
        </label>
      )}

      {error && <p role="alert">{error}</p>}

      <button className="member-primary" disabled={busy}>
        {busy
          ? 'Please wait...'
          : view === 'Support'
            ? 'Send message'
            : 'Save changes'}
      </button>
    </form>
  );
}

// ============================================
// USER FEEDBACK FORM AND HISTORY
// ============================================

const feedbackStyles = {
  wrapper: {
    display: 'grid',
    gap: 18,
    padding: '4px 0 28px',
    color: '#eaf0ff'
  },
  hero: {
    background: 'linear-gradient(125deg,#263f9e,#7150d8)',
    color: '#fff',
    borderRadius: 18,
    padding: '22px 18px'
  },
  card: {
    background: 'linear-gradient(155deg,#182a50,#101c38)',
    border: '1px solid #304a7b',
    borderRadius: 16,
    padding: 18,
    boxShadow: '0 10px 30px rgba(0,5,24,.25)'
  },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 700,
    color: '#d9e6ff',
    marginBottom: 8
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    background: '#0c1934',
    border: '1px solid #36517f',
    borderRadius: 11,
    padding: '13px 12px',
    color: '#eaf0ff',
    fontSize: 14,
    fontFamily: 'inherit',
    outlineColor: '#6474e8'
  },
  field: {
    display: 'grid',
    gap: 7,
    marginBottom: 17
  },
  primary: {
    width: '100%',
    padding: '14px 16px',
    border: 0,
    borderRadius: 12,
    background: 'linear-gradient(110deg,#385ddb,#7042ce)',
    color: '#fff',
    fontWeight: 750,
    fontSize: 14,
    cursor: 'pointer'
  },
  secondary: {
    padding: '9px 14px',
    background: '#1a315b',
    border: '1px solid #4565a0',
    borderRadius: 10,
    color: '#e4ecff',
    cursor: 'pointer',
    fontWeight: 650
  },
  tag: {
    display: 'inline-block',
    padding: '6px 10px',
    background: '#223b66',
    color: '#c7d8fb',
    borderRadius: 30,
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'capitalize'
  },
  muted: {
    color: '#a9bce0',
    fontSize: 12,
    lineHeight: 1.6
  },
  alert: {
    padding: 13,
    background: '#4a2035',
    border: '1px solid #a44b69',
    color: '#ffd3dc',
    borderRadius: 11,
    fontSize: 13
  },
  success: {
    padding: 13,
    background: '#123f42',
    border: '1px solid #2b8b87',
    color: '#a2f8d5',
    borderRadius: 11,
    fontSize: 13
  }
};

function feedbackDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function FeedbackView() {
  const [category, setCategory] = useState('general');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rating, setRating] = useState(5);

  const [tab, setTab] = useState('new');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [feedback, setFeedback] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [historyError, setHistoryError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (tab !== 'history') return;

    let cancelled = false;

    async function loadFeedback() {
      setLoading(true);
      setHistoryError('');

      try {
        const { data } = await client.get('/feedback', {
          params: { page }
        });

        if (cancelled) return;

        setFeedback(
          Array.isArray(data?.feedback)
            ? data.feedback
            : []
        );

        setTotalPages(
          Math.max(1, Number(data?.totalPages) || 1)
        );
      } catch (err) {
        if (!cancelled) {
          setHistoryError(errorText(err));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadFeedback();

    return () => {
      cancelled = true;
    };
  }, [tab, page, reload]);

  async function submitFeedback(e) {
    e.preventDefault();

    if (busy) return;

    setError('');
    setSuccess('');

    if (subject.trim().length < 3) {
      setError('Subject must be at least 3 characters.');
      return;
    }

    if (body.trim().length < 5) {
      setError('Message must be at least 5 characters.');
      return;
    }

    setBusy(true);

    try {
      const { data } = await client.post('/feedback', {
        category,
        subject: subject.trim(),
        message: body.trim(),
        rating
      });

      setSuccess(
        `Feedback #${data?.feedback?.id || ''} submitted successfully.`
      );

      setCategory('general');
      setSubject('');
      setBody('');
      setRating(5);
      setPage(1);
      setReload(n => n + 1);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="khelv-feedback-root" style={feedbackStyles.wrapper}>
      <style>{`
        .ac-fullview:has(.khelv-feedback-root),
        .ac-fullview:has(.khelv-feedback-root) .ac-fullview-inner,
        .ac-fullview:has(.khelv-feedback-root) .ac-fullview-body {
          background: #0a1530 !important;
          color: #eaf0ff !important;
        }
        .ac-fullview:has(.khelv-feedback-root) .ac-fullview-header {
          background: #102249 !important;
          border-bottom: 1px solid #304a7b !important;
          color: #f5f8ff !important;
        }
        .ac-fullview:has(.khelv-feedback-root) .ac-fullview-title,
        .khelv-feedback-root h3,
        .khelv-feedback-root strong { color: #f3f7ff !important; }
        .khelv-feedback-root input,
        .khelv-feedback-root textarea,
        .khelv-feedback-root select {
          color: #eaf0ff !important;
          background-color: #0c1934 !important;
          border-color: #36517f !important;
          color-scheme: dark;
        }
        .khelv-feedback-root input::placeholder,
        .khelv-feedback-root textarea::placeholder { color: #8da6ce !important; }
        .khelv-feedback-root input:focus,
        .khelv-feedback-root textarea:focus,
        .khelv-feedback-root select:focus {
          outline: 2px solid #6889ff;
          outline-offset: 1px;
        }
      `}</style>
      <div style={feedbackStyles.hero}>
        <div
          style={{
            fontSize: 12,
            opacity: .8,
            letterSpacing: 1.5,
            marginBottom: 8
          }}
        >
          KHELV CLUB · MEMBER SUPPORT
        </div>

        <h2
          style={{
            margin: '0 0 8px',
            fontSize: 23,
            color: '#fff'
          }}
        >
          Your Feedback Matters
        </h2>

        <p
          style={{
            margin: 0,
            fontSize: 13,
            lineHeight: 1.7,
            color: '#e4e9ff'
          }}
        >
          Share your experience, report an issue or
          suggest an improvement. Our team can review
          your feedback and respond here.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10
        }}
      >
        <button
          type="button"
          onClick={() => setTab('new')}
          style={{
            ...feedbackStyles.secondary,
            background: tab === 'new' ? '#405ed1' : '#1a315b',
            color: tab === 'new' ? '#fff' : '#d7e5ff'
          }}
        >
          ✎ New Feedback
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('history');
            setReload(n => n + 1);
          }}
          style={{
            ...feedbackStyles.secondary,
            background: tab === 'history' ? '#405ed1' : '#1a315b',
            color: tab === 'history' ? '#fff' : '#d7e5ff'
          }}
        >
          ◷ My Feedback
        </button>
      </div>

      {tab === 'new' ? (
        <div style={feedbackStyles.card}>
          <h3
            style={{
              margin: '0 0 6px',
              fontSize: 17
            }}
          >
            Submit Feedback
          </h3>

          <p style={feedbackStyles.muted}>
            Please do not include passwords, OTPs or
            sensitive payment details.
          </p>

          <form onSubmit={submitFeedback}>
            <div style={feedbackStyles.field}>
              <label
                htmlFor="khelv-feedback-category"
                style={feedbackStyles.label}
              >
                Category
              </label>

              <select
                id="khelv-feedback-category"
                value={category}
                onChange={e => setCategory(e.target.value)}
                style={feedbackStyles.input}
                required
              >
                <option value="general">General Feedback</option>
                <option value="complaint">Complaint</option>
                <option value="suggestion">Suggestion</option>
                <option value="bug">Report a Bug</option>
                <option value="payment">Payment Issue</option>
                <option value="game">Game Issue</option>
                <option value="account">Account Issue</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div style={feedbackStyles.field}>
              <label
                htmlFor="khelv-feedback-subject"
                style={feedbackStyles.label}
              >
                Subject
              </label>

              <input
                id="khelv-feedback-subject"
                value={subject}
                onChange={e => setSubject(e.target.value)}
                placeholder="What is your feedback about?"
                minLength={3}
                maxLength={200}
                style={feedbackStyles.input}
                required
              />
            </div>

            <div style={feedbackStyles.field}>
              <label style={feedbackStyles.label}>
                Your Rating
              </label>

              <div
                role="group"
                aria-label="Your rating"
                style={{
                  display: 'flex',
                  gap: 5,
                  flexWrap: 'wrap'
                }}
              >
                {[1, 2, 3, 4, 5].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`${n} stars`}
                    aria-pressed={rating === n}
                    style={{
                      background: 'transparent',
                      border: 0,
                      fontSize: 31,
                      padding: '3px 4px',
                      cursor: 'pointer',
                      color: n <= rating
                        ? '#f2b331'
                        : '#cbd2de'
                    }}
                  >
                    {n <= rating ? '★' : '☆'}
                  </button>
                ))}
              </div>

              <span style={feedbackStyles.muted}>
                {rating} out of 5 stars
              </span>
            </div>

            <div style={feedbackStyles.field}>
              <label
                htmlFor="khelv-feedback-message"
                style={feedbackStyles.label}
              >
                Your Message
              </label>

              <textarea
                id="khelv-feedback-message"
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Describe your experience or issue..."
                rows={6}
                minLength={5}
                maxLength={5000}
                style={{
                  ...feedbackStyles.input,
                  resize: 'vertical',
                  lineHeight: 1.6
                }}
                required
              />

              <span
                style={{
                  ...feedbackStyles.muted,
                  textAlign: 'right'
                }}
              >
                {body.length} / 5000
              </span>
            </div>

            {error && (
              <p role="alert" style={feedbackStyles.alert}>
                {error}
              </p>
            )}

            {success && (
              <div role="status" style={feedbackStyles.success}>
                {success}

                <button
                  type="button"
                  onClick={() => {
                    setTab('history');
                    setReload(n => n + 1);
                  }}
                  style={{
                    ...feedbackStyles.secondary,
                    display: 'block',
                    marginTop: 12
                  }}
                >
                  View My Feedback
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              style={{
                ...feedbackStyles.primary,
                marginTop: 12,
                opacity: busy ? .65 : 1
              }}
            >
              {busy ? 'Submitting...' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 13 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10
            }}
          >
            <h3 style={{ margin: 0, fontSize: 17 }}>
              My Feedback History
            </h3>

            <button
              type="button"
              disabled={loading}
              onClick={() => setReload(n => n + 1)}
              style={feedbackStyles.secondary}
            >
              ↻ Refresh
            </button>
          </div>

          {loading && (
            <p style={feedbackStyles.muted}>
              Loading feedback...
            </p>
          )}

          {historyError && (
            <p role="alert" style={feedbackStyles.alert}>
              {historyError}
            </p>
          )}

          {!loading && !historyError &&
            feedback.length === 0 && (
              <div
                style={{
                  ...feedbackStyles.card,
                  textAlign: 'center',
                  padding: 30
                }}
              >
                <div style={{ fontSize: 35 }}>✉</div>

                <h3>No Feedback Yet</h3>

                <p style={feedbackStyles.muted}>
                  Your submitted feedback will appear here.
                </p>

                <button
                  type="button"
                  style={feedbackStyles.secondary}
                  onClick={() => setTab('new')}
                >
                  Write Feedback
                </button>
              </div>
            )}

          {!loading && !historyError &&
            feedback.map(item => (
              <article
                key={item.id}
                style={feedbackStyles.card}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    flexWrap: 'wrap'
                  }}
                >
                  <strong
                    style={{
                      fontSize: 15,
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {item.subject}
                  </strong>

                  <span
                    style={{
                      ...feedbackStyles.tag,
                      background:
                        item.status === 'resolved'
                          ? '#174b43'
                          : item.status === 'reviewed'
                            ? '#203d74'
                            : '#59411e',
                      color:
                        item.status === 'resolved'
                          ? '#9bf3ce'
                          : item.status === 'reviewed'
                            ? '#b7caff'
                            : '#ffdb8d'
                    }}
                  >
                    {item.status || 'pending'}
                  </span>
                </div>

                <p style={feedbackStyles.muted}>
                  #{item.id} · {feedbackDate(item.created_at)}
                </p>

                <span style={feedbackStyles.tag}>
                  {item.category}
                </span>

                {item.rating != null && (
                  <span
                    style={{
                      color: '#e7a923',
                      marginLeft: 9,
                      fontSize: 15
                    }}
                  >
                    {'★'.repeat(
                      Math.max(
                        0,
                        Math.min(5, Number(item.rating) || 0)
                      )
                    )}
                  </span>
                )}

                <p
                  style={{
                    fontSize: 13,
                    lineHeight: 1.7,
                    color: '#d3e0fa',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere'
                  }}
                >
                  {item.message}
                </p>

                {item.admin_reply ? (
                  <div
                    style={{
                      background: '#153c42',
                      border: '1px solid #317d7c',
                      borderRadius: 12,
                      padding: 14,
                      marginTop: 12
                    }}
                  >
                    <strong
                      style={{
                        color: '#9bf3ce',
                        fontSize: 13
                      }}
                    >
                      ✓ Admin Reply
                    </strong>

                    <p
                      style={{
                        fontSize: 13,
                        color: '#d0f6eb',
                        lineHeight: 1.7,
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere'
                      }}
                    >
                      {item.admin_reply}
                    </p>

                    <span style={feedbackStyles.muted}>
                      {feedbackDate(item.replied_at)}
                    </span>
                  </div>
                ) : (
                  <p style={feedbackStyles.muted}>
                    Awaiting admin response
                  </p>
                )}
              </article>
            ))}

          {!loading && !historyError && totalPages > 1 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                gap: 12
              }}
            >
              <button
                type="button"
                disabled={page <= 1}
                style={feedbackStyles.secondary}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                Previous
              </button>

              <span style={feedbackStyles.muted}>
                {page} / {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                style={feedbackStyles.secondary}
                onClick={() => setPage(p => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MenuRow({ icon, title, sub, end, onClick, to }) {
  const content = (
    <>
      <AccountIcon name={icon} />

      <span className="ac-menu-copy">
        <strong>{title}</strong>
        {sub && <small>{sub}</small>}
      </span>

      {end && <span className="ac-menu-end">{end}</span>}

      <span className="ac-chevron" aria-hidden="true" />
    </>
  );

  return to ? (
    <Link className="ac-menu-row" to={to}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      className="ac-menu-row"
      onClick={onClick}
    >
      {content}
    </button>
  );
}

function HistoryCard({ icon, title, sub, onClick, to }) {
  const content = (
    <>
      <AccountIcon name={icon} size={33} />

      <span>
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
    </>
  );

  return to ? (
    <Link className="ac-history-card" to={to}>
      {content}
    </Link>
  ) : (
    <button
      className="ac-history-card"
      type="button"
      onClick={onClick}
    >
      {content}
    </button>
  );
}

export default function Account() {
  const {lang,t}=useLanguage();
  const [attempt,retry]=useState(0);
  const { site } = useSite();
  const cached = useAuthStore(s => s.user);
  const user = useRemote('/auth/me');
  const inbox = useRemote('/notifications', 15000);
  const wallet = useWallet();

  useEffect(() => {
    if (user.data) {
      useAuthStore.getState().setUser(user.data);
    }
  }, [user.data]);

  const [params, setParams] = useSearchParams();
  const view = params.get('view');

  const alerts = useRemote(
    view === 'Announcements'
      ? '/games/announcements'
      : null
  );

  const [gameStats, setGameStats] = useState([]);
  const [gameHistoryLoading, setGameHistoryLoading] = useState(false);
  const [failedGames,setFailedGames]=useState([]);

  const [message, setMessage] = useState('');
  const [showLogout, setShowLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const navigate = useNavigate();

  const me = user.data || cached;
  const showGamePanel = view === 'Game statistics';

  useEffect(() => {
    if (!showGamePanel) return;

    let cancelled = false;

    async function loadGameActivity() {
      setGameHistoryLoading(true);
      setFailedGames([]);
      setGameStats([]);

      try {
        const results = await Promise.allSettled(
          LOTTERY_CODES.map(code =>
            client.get('/lottery/' + code, {
              timeout: 10000
            })
          )
        );

        if (cancelled) return;

        const statsMap = new Map();
        setFailedGames(LOTTERY_CODES.filter((_,i)=>results[i].status==='rejected'));

        results.forEach((res, idx) => {
          if (res.status !== 'fulfilled') return;

          const code = LOTTERY_CODES[idx];

          const mine = Array.isArray(res.value?.data?.mine)
            ? res.value.data.mine
            : [];

          mine.forEach(item => {
            const prev = statsMap.get(code) || {
              game: code,
              rounds: 0, pending: 0, archived: 0,
              wins: 0,
              staked: 0,
              earned: 0
            };

            prev.rounds += 1;

            if(item.archived) prev.archived++;
            else if(item.correct == null) prev.pending++;
            else if (Number(item.correct) === 1) {
              prev.wins += 1;
            }

            prev.staked += Number(item.stake) || 0;

            prev.earned += Number(
              item.payout ?? item.earned
            ) || 0;

            statsMap.set(code, prev);
          });
        });

        setGameStats(Array.from(statsMap.values()));
      } catch (err) {
        if (!cancelled) {
          setFailedGames(LOTTERY_CODES);
        }
      } finally {
        if (!cancelled) {
          setGameHistoryLoading(false);
        }
      }
    }

    loadGameActivity();

    return () => {
      cancelled = true;
    };
  }, [showGamePanel, view, attempt]);

  const unread = inbox.error
    ? 0
    : inbox.data?.notifications?.filter(
        n => !n.broadcast && !n.read_at
      ).length || 0;

  function open(title) {
    setMessage('');
    setParams(
      title ? { view: title } : {},
      { replace: true }
    );
  }

  function done(notice) {
    open('');
    setMessage(notice);

    if (view === 'Edit profile') {
      user.reload();
    }

    if (
      view === 'Support' ||
      view === 'Change password'
    ) {
      inbox.reload();
      wallet.reload();
    }
  }

  async function refreshBalance() {
    if (refreshing) return;

    setRefreshing(true);

    try {
      await wallet.reload();
    } finally {
      setRefreshing(false);
    }
  }

  async function signOut() {
    if (loggingOut) return;

    setLoggingOut(true);

    const store = useAuthStore.getState();

    try {
      await logout(store.refreshToken);
    } catch (err) {
      console.error('Logout API failed:', err);
    } finally {
      store.logout();
      setShowLogout(false);
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  }

  const mainBalance = wallet.data?.balance;

  return (
    <MemberPage>
      <div className="ac-page">
        {!me && !user.error && (
          <div
            className="account-skeleton"
            role="status"
            aria-label="Loading profile"
          >
            <i />
            <i />
          </div>
        )}

        {user.error && <Loading state={user} />}

        {me && (
          <>
            <div className="ac-gradient">
              <div className="ac-profile">
                <button
                  type="button"
                  className="ac-avatar"
                  onClick={() => open('Edit profile')}
                  aria-label="Edit profile"
                >
                  {me.avatar_url
                    ? <Avatar id={me.avatar_url} />
                    : (
                      <img
                        src="/images/navigation/default-avatar.webp"
                        alt=""
                      />
                    )}
                </button>

                <div className="ac-profile-info">
                  <div className="ac-name-line">
                    <strong>
                      {me.nickname || 'Member ' + me.public_id}
                    </strong>

                    <span className="ac-vip">
                      <AccountIcon name="badge" size={26} />
                      <b>VIP{me.vip_level}</b>
                    </span>
                  </div>

                  <div className="ac-uid">
                    <span>UID</span>
                    <span>{me.public_id}</span>

                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(
                          String(me.public_id)
                        )
                      }
                      aria-label="Copy UID"
                    >
                      <Icon name="copy" size={13} />
                    </button>
                  </div>

                  <small>
                    {me.last_login_at
                      ? t('Last login')
                      : t('Registered')}:{' '}
                    {inputIST(
                      me.last_login_at || me.created_at
                    ).replace('T', ' ') || '—'}
                  </small>
                </div>
              </div>
            </div>

            <section className="ac-balance">
              <div className="ac-balance-label">
                {wallet.error || (
                  t('Total balance')
                )}
              </div>

              <div className="ac-balance-number">
                <strong>
                  {Number.isFinite(mainBalance) && !wallet.error
                    ? formatMoney(mainBalance, 'en-IN', '')
                    : '—'}
                </strong>

                <button
                  type="button"
                  onClick={refreshBalance}
                  disabled={refreshing}
                  aria-label="Refresh wallet balance"
                >
                  <AccountIcon name="refresh" size={18} />
                </button>
              </div>

              <div className="ac-balance-actions">
                <ARWallet />

                <Link to="/wallet?from=account">
                  <AccountIcon name="deposit" size={30} />
                  <strong>
                    {t(me?.demo ? 'Wallet' : 'Deposit')}
                  </strong>
                </Link>

                <button
                  type="button"
                  onClick={() => open('Withdraw')}
                >
                  <AccountIcon name="withdraw" size={30} />
                  <strong>{t('Withdraw')}</strong>
                </button>

                <button
                  type="button"
                  onClick={() => open('VIP')}
                >
                  <AccountIcon name="vip" size={30} />
                  <strong>VIP</strong>
                </button>
              </div>
            </section>

            {message && !view && (
              <p className="ac-notice" role="status">
                {message}
              </p>
            )}

            <div className="ac-history-grid">
              <HistoryCard
                icon="history"
                title={lang.id === 'en' ? 'Game History' : t('Game history')}
                sub={lang.id==='en'?'My game history':undefined}
                onClick={() => open('Game history')}
              />

              <HistoryCard
                icon="transaction"
                title={lang.id === 'en' ? 'Transaction' : t('Transaction history')}
                sub={lang.id==='en'?'My transaction history':undefined}
                onClick={() => open('Transaction history')}
              />

              <HistoryCard
                icon="bookmark"
                title={t('Deposit')}
                sub={lang.id==='en'?'My deposit history':undefined}
                to="/wallet?view=history&from=account"
              />

              <HistoryCard
                icon="payout"
                title={t('Withdraw')}
                sub={lang.id==='en'?'My withdraw history':undefined}
                onClick={() => open('Withdrawal history')}
              />
            </div>

            <section className="ac-menu">
              <MenuRow
                icon="notification"
                title={t('Notification')}
                end={
                  unread > 0
                    ? <span className="ac-count">{unread}</span>
                    : null
                }
                onClick={() => open('Notifications')}
              />

              <MenuRow
                icon="gift"
                title={t('Gifts')}
                to="/activity"
              />

              <MenuRow
                icon="coupon"
                title={lang.id === 'en' ? 'My Top-Up Coupons' : t('Coupons')}
                onClick={() => open('Coupons')}
              />

              <MenuRow
                icon="chart"
                title={t('Game statistics')}
                onClick={() => open('Game statistics')}
              />

              <MenuRow
                icon="language"
                title={t('Language')}
                end={lang.native}
                onClick={() => open('Language')}
              />
            </section>

            <section className="ac-service">
              <h2>{t('Service center')}</h2>

              <div className="ac-service-grid">
                {[
                  ['Settings', 'settings'],
                  ['Feedback', 'feedback'],
                  ['Announcement', 'announcement'],
                  ['Customer Service', 'support'],
                  ["Beginner's Guide", 'guide'],
                  ['About us', 'about']
                ].map(([title, icon]) => (
                  <button
                    type="button"
                    key={title}
                    onClick={() => {
                      const target = {
                        Feedback: 'Feedback',
                        Announcement: 'Announcements',
                        'Customer Service': 'Support',
                        "Beginner's Guide": 'Guide',
                        'About us': 'About'
                      }[title] || title;

                      open(target);
                    }}
                  >
                    <AccountIcon name={icon} />
                    <small>{t(({'Customer Service':'Support',"Beginner's Guide":'Guide','About us':'About'})[title]||title)}</small>
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              className="ac-logout"
              onClick={() => setShowLogout(true)}
            >
              <Icon name="power" size={22} />
              {' '}{t('Log out')}
            </button>

            {showLogout && (
              <div
                className="khelv-logout-overlay"
                onClick={() =>
                  !loggingOut && setShowLogout(false)
                }
              >
                <div
                  className="khelv-logout-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="khelv-logout-title"
                  onClick={e => e.stopPropagation()}
                >
                  <div className="khelv-logout-icon">
                    ⏻
                  </div>

                  <h2 id="khelv-logout-title">
                    {t('Log out')}
                  </h2>

                  <p>{t('Do you want to log out?')}</p>

                  <button
                    className="khelv-logout-confirm"
                    type="button"
                    onClick={signOut}
                    disabled={loggingOut}
                  >
                    {loggingOut
                      ? 'Logging out...'
                      : t('Confirm')}
                  </button>

                  <button
                    className="khelv-logout-cancel"
                    type="button"
                    onClick={() => setShowLogout(false)}
                    disabled={loggingOut}
                  >
                    {t('Cancel')}
                  </button>
                </div>
              </div>
            )}

            {view && (
              <FullScreenOptionView
                title={view}
                onClose={() =>
                  open(
                    ['Terms','Privacy'].includes(view) ? 'About' :
                    view === 'Withdrawal history' &&
                    params.get('from') === 'withdraw'
                      ? 'Withdraw'
                      : ''
                  )
                }
                showHistory={() =>
                  setParams(
                    {
                      view: 'Withdrawal history',
                      from: 'withdraw'
                    },
                    { replace: true }
                  )
                }
              >
                {view === 'Change password' && me?.demo
                  ? (
                    <p>
                      The owner manages your shared password
                      in Administrators.
                    </p>
                  )
                  : (
                    ['Support', 'Edit profile', 'Change password']
                      .includes(view) && (
                      <AccountForm
                        key={view}
                        user={me}
                        view={view}
                        done={done}
                      />
                    )
                  )}

                {view === 'Feedback' && (
                  <FeedbackView />
                )}

                {view === 'Settings' && (
                  <>
                    <MenuRow
                      icon="settings"
                      title={t('Edit profile')}
                      onClick={() => open('Edit profile')}
                    />

                    <MenuRow
                      icon="settings"
                      title={t('Change password')}
                      onClick={() => open('Change password')}
                    />
                  </>
                )}

                {view === 'Notifications' && (
                  <AccountNotifications inbox={inbox} />
                )}

                {view === 'Announcements' && (
                  <>
                    <Loading state={alerts} />

                    {alerts.data?.announcements?.map(a => (
                      <article
                        className="ac-detail-item"
                        key={a.id}
                      >
                        <strong>{a.title}</strong>
                        <p>{a.content}</p>
                      </article>
                    ))}

                    {alerts.data &&
                      !alerts.data.announcements?.length && (
                      <p>No announcements yet.</p>
                    )}
                  </>
                )}

                {view === 'Game history' && (
                  <AccountHistory kind="bets" />
                )}

                {view === 'Transaction history' && (
                  <AccountHistory kind="transactions" />
                )}

                {view === 'Withdrawal history' && (
                  <AccountHistory kind="withdrawals" />
                )}

                {['Game statistics','About','Guide','Language'].includes(view) && (
                  <AccountHub view={view} site={site} open={open} rows={gameStats}
                    demo={me?.demo} failed={failedGames} loading={gameHistoryLoading}
                    retry={()=>retry(n=>n+1)}/>
                )}

                {view === 'Withdraw' && (
                  me?.demo
                    ? <p>Demo coins cannot be withdrawn.</p>
                    : (
                      <AccountWithdraw
                        wallet={wallet}
                        refresh={refreshBalance}
                        refreshing={refreshing}
                      />
                    )
                )}

                {view === 'Coupons' && (
                  <p>
                    Top-up coupons are not supported by
                    the current backend yet.
                  </p>
                )}

                {view === 'VIP' && (
                  <AccountVip user={me} />
                )}

                {view === 'Support' && (
                  <p>{site?.support}</p>
                )}

                {['Terms','Privacy'].includes(view) && (
                  <div className="hub">
                    <article>
                      <strong>{site?.title || 'KHELV CLUB'}</strong>
                      <p style={{whiteSpace:'pre-wrap'}}>{view==='Privacy'
                        ? site?.privacy || t('Contact support for questions about your account data and history.')
                        : me?.demo ? t('Demo coins have no cash value.')
                          : site?.terms || t('Your deposits, bets and winnings use the same INR wallet.')}</p>
                    </article>
                    <button className="hub-link" onClick={()=>open('Support')}>{t('Support')} <b>›</b></button>
                  </div>
                )}
              </FullScreenOptionView>
            )}
          </>
        )}
      </div>
    </MemberPage>
  );
}
