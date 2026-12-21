
import React, { useEffect, useMemo, useState } from "react";
import { api } from "./api";

const C = {
  bg: "#0e1830",
  panel: "#172441",
  panel2: "#1d2d4e",
  border: "#304365",
  text: "#edf3ff",
  muted: "#9badcd",
  blue: "#7798ff",
  green: "#52dfb0",
  red: "#ff8497",
  yellow: "#ffd17d"
};

const PAGES = {
  "Customer Service": {
    title: "Customer Service",
    subtitle: "Manage customer support requests",
    endpoint: "/support/tickets",
    collection: "tickets"
  },
  "Users Feedback": {
    title: "Users Feedback",
    subtitle: "Review and respond to member feedback",
    endpoint: "/support/feedback",
    collection: "feedback"
  },
  "Live Chat": {
    title: "Live Chat",
    subtitle: "Customer conversations and live assistance",
    endpoint: "/support/chats",
    collection: "chats"
  }
};

const icons = {
  "Customer Service": "☏",
  "Users Feedback": "▤",
  "Live Chat": "◉",
  Telegram: "➤",
  "Go to Website": "↗"
};

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function statusColor(value) {
  const status = String(value || "").toLowerCase();

  if (["resolved", "closed", "completed"].includes(status)) {
    return C.green;
  }
  if (["pending", "open", "waiting"].includes(status)) {
    return C.yellow;
  }
  if (["rejected", "blocked"].includes(status)) {
    return C.red;
  }
  return C.blue;
}

function StatusBadge({ status }) {
  const color = statusColor(status);

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        padding: "7px 11px",
        borderRadius: 9,
        background: `${color}15`,
        border: `1px solid ${color}40`,
        color,
        fontSize: 11,
        fontWeight: 750,
        textTransform: "capitalize",
        whiteSpace: "nowrap"
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color
        }}
      />
      {status || "Unknown"}
    </span>
  );
}

function Empty({ title, description }) {
  return (
    <div style={styles.empty}>
      <div style={{ fontSize: 32, color: C.blue }}>◇</div>
      <strong style={{ fontSize: 15 }}>{title}</strong>
      <p style={styles.muted}>{description}</p>
    </div>
  );
}

function RecordCard({ item, type }) {
  const [expanded, setExpanded] = useState(false);

  const title =
    item.subject ||
    item.title ||
    item.name ||
    (type === "Live Chat" ? "Conversation" : "Support Request");

  const description =
    item.message ||
    item.description ||
    item.feedback ||
    item.last_message ||
    "";

  const fields = Object.entries(item).filter(
    ([key]) =>
      ![
        "subject",
        "title",
        "name",
        "message",
        "description",
        "feedback",
        "last_message"
      ].includes(key)
  );

  return (
    <article style={styles.record}>
      <div style={styles.recordTop}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={styles.recordTitle}>{title}</strong>
          <div style={styles.recordMeta}>
            ID: {item.id ?? "—"} · {formatDate(item.created_at)}
          </div>
        </div>
        <StatusBadge status={item.status} />
      </div>

      {description && (
        <p style={styles.description}>{description}</p>
      )}

      <button
        type="button"
        style={styles.smallButton}
        onClick={() => setExpanded(v => !v)}
        aria-expanded={expanded}
      >
        {expanded ? "Hide Details" : "View Details"}
      </button>

      {expanded && (
        <div style={styles.details}>
          {fields.length ? (
            fields.map(([key, value]) => (
              <div key={key} style={styles.detailRow}>
                <span style={styles.muted}>
                  {key.replace(/_/g, " ")}
                </span>
                <strong style={styles.detailValue}>
                  {value == null
                    ? "—"
                    : typeof value === "object"
                      ? JSON.stringify(value)
                      : String(value)}
                </strong>
              </div>
            ))
          ) : (
            <span style={styles.muted}>
              No additional details
            </span>
          )}
        </div>
      )}
    </article>
  );
}

function FeedbackCard({ item, onView, onEdit, readOnly }) {
  const member =
    item.name ||
    item.nickname ||
    item.public_id ||
    "Member";

  const rating = Math.max(
    0,
    Math.min(5, Number(item.rating) || 0)
  );

  return (
    <article style={styles.feedbackCard}>
      <div style={styles.feedbackTop}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={styles.feedbackId}>
            <span>FEEDBACK #{item.id}</span>
            <span style={styles.dot}>•</span>
            <span>{formatDate(item.created_at)}</span>
          </div>

          <h3 style={styles.feedbackTitle}>
            {item.subject || "Member Feedback"}
          </h3>
        </div>

        <StatusBadge status={item.status} />
      </div>

      <div style={styles.feedbackBody}>
        <div style={styles.memberInline}>
          <div style={styles.avatar}>
            {String(member).charAt(0).toUpperCase()}
          </div>

          <div style={{ minWidth: 0 }}>
            <strong style={styles.memberName}>{member}</strong>
            <div style={styles.recordMeta}>
              UID: {item.public_id || item.user_id || "—"}
            </div>
          </div>
        </div>

        <div style={styles.feedbackInfo}>
          <span style={styles.categoryTag}>
            {item.category || "general"}
          </span>

          {item.rating != null && (
            <span style={styles.rating}>
              {"★".repeat(rating)}
              <span style={{ color: "#586782" }}>
                {"☆".repeat(5 - rating)}
              </span>
            </span>
          )}
        </div>
      </div>

      <p style={styles.feedbackExcerpt}>
        {item.message || "No message"}
      </p>

      <div style={styles.feedbackFooter}>
        <div style={styles.replyIndicator}>
          <span
            style={{
              color: item.admin_reply ? C.green : C.muted
            }}
          >
            {item.admin_reply ? "✓" : "◷"}
          </span>
          {item.admin_reply
            ? "Admin replied"
            : "Awaiting response"}
        </div>

        <div style={styles.feedbackActions}>
          <button
            type="button"
            style={styles.smallButton}
            onClick={() => onView(item)}
          >
            View Details
          </button>

          {!readOnly && (
            <button
              type="button"
              style={styles.primaryButton}
              onClick={() => onEdit(item)}
            >
              {item.admin_reply ? "Edit Reply" : "Reply"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function FeedbackModal({
  item,
  readOnly,
  onClose,
  onSaved
}) {
  const [status, setStatus] = useState(
    item.status || "pending"
  );
  const [reply, setReply] = useState(
    item.admin_reply || ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event) {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, saving]);

  async function save() {
    if (saving || readOnly) return;

    if (reply.length > 5000) {
      setError("Reply cannot exceed 5000 characters.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await api(`/support/feedback/${item.id}`, {
        method: "PATCH",
        body: {
          status,
          admin_reply: reply
        }
      });

      onSaved();
    } catch (err) {
      setError(
        err?.message || "Unable to update feedback."
      );
    } finally {
      setSaving(false);
    }
  }

  const member =
    item.name ||
    item.nickname ||
    item.public_id ||
    "Member";

  const rating = Math.max(
    0,
    Math.min(5, Number(item.rating) || 0)
  );

  return (
    <div
      style={styles.modalBackdrop}
      onMouseDown={e => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Feedback details"
        style={styles.modal}
      >
        <div style={styles.modalHeader}>
          <div style={{ minWidth: 0 }}>
            <div style={styles.eyebrow}>
              KHELV CLUB · FEEDBACK
            </div>
            <h2 style={styles.modalTitle}>
              {readOnly ? "Feedback Details" : "Manage Feedback"}
            </h2>
            <div style={styles.recordMeta}>
              Feedback #{item.id} · {formatDate(item.created_at)}
            </div>
          </div>

          <button
            type="button"
            style={styles.closeButton}
            disabled={saving}
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div style={styles.modalBody}>
          <div style={styles.modalMember}>
            <div style={styles.avatar}>
              {String(member).charAt(0).toUpperCase()}
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{member}</strong>
              <div style={styles.recordMeta}>
                User ID: {item.public_id || item.user_id || "—"}
              </div>
            </div>

            <StatusBadge status={item.status} />
          </div>

          <div style={styles.modalTags}>
            <span style={styles.categoryTag}>
              {item.category || "general"}
            </span>

            {item.rating != null && (
              <span style={styles.rating}>
                {"★".repeat(rating)}
                {"☆".repeat(5 - rating)}
              </span>
            )}
          </div>

          <div style={styles.originalMessage}>
            <div style={styles.sectionLabel}>
              MEMBER FEEDBACK
            </div>
            <h3 style={styles.messageTitle}>
              {item.subject || "Member Feedback"}
            </h3>
            <p style={styles.fullMessage}>
              {item.message || "No message"}
            </p>
          </div>

          {item.admin_reply && (
            <div style={styles.replyBox}>
              <strong style={{ color: C.green }}>
                ✓ Admin Response
              </strong>
              <p style={styles.fullMessage}>
                {item.admin_reply}
              </p>
              <span style={styles.recordMeta}>
                {formatDate(item.replied_at)}
              </span>
            </div>
          )}

          <div style={styles.detailGrid}>
            <div>
              <span style={styles.detailLabel}>Feedback ID</span>
              <strong>#{item.id}</strong>
            </div>
            <div>
              <span style={styles.detailLabel}>Submitted</span>
              <strong>{formatDate(item.created_at)}</strong>
            </div>
            <div>
              <span style={styles.detailLabel}>Updated</span>
              <strong>{formatDate(item.updated_at)}</strong>
            </div>
            <div>
              <span style={styles.detailLabel}>Status</span>
              <strong style={{ color: statusColor(item.status) }}>
                {item.status || "Pending"}
              </strong>
            </div>
          </div>

          {!readOnly && (
            <div style={styles.editor}>
              <div style={styles.sectionLabel}>
                ADMIN ACTION
              </div>

              <label style={styles.fieldLabel}>
                Feedback Status
              </label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                style={{ ...styles.select, width: "100%" }}
              >
                <option value="pending">Pending</option>
                <option value="reviewed">Reviewed</option>
                <option value="resolved">Resolved</option>
              </select>

              <label style={styles.fieldLabel}>
                Admin Reply
              </label>
              <textarea
                value={reply}
                onChange={e => setReply(e.target.value)}
                placeholder="Write your response to the member..."
                rows={5}
                maxLength={5000}
                style={styles.textarea}
              />

              <div style={styles.charCount}>
                {reply.length} / 5000
              </div>
            </div>
          )}

          {error && (
            <div role="alert" style={styles.error}>
              {error}
            </div>
          )}
        </div>

        <div style={styles.modalActions}>
          <button
            type="button"
            style={styles.cancelButton}
            onClick={onClose}
            disabled={saving}
          >
            {readOnly ? "Close" : "Cancel"}
          </button>

          {!readOnly && (
            <button
              type="button"
              style={styles.primaryButton}
              disabled={saving}
              onClick={save}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ExternalPage({ page, readOnly }) {
  const isTelegram = page === "Telegram";
  const key = isTelegram ? "telegram_url" : "website_url";

  const [value, setValue] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    api("/support/settings")
      .then(result => {
        if (!active) return;
        const next = result?.settings?.[key] || "";
        setValue(next);
        setDraft(next);
      })
      .catch(err => {
        if (active) {
          setError(err.message || "Could not load settings");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [key]);

  async function save(event) {
    event.preventDefault();

    if (readOnly || saving) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await api("/support/settings", {
        method: "PUT",
        body: JSON.stringify({ [key]: draft.trim() })
      });

      const next = result?.settings?.[key] ?? draft.trim();

      setValue(next);
      setDraft(next);
      setSuccess("Link saved successfully.");
    } catch (err) {
      setError(err.message || "Unable to save link");
    } finally {
      setSaving(false);
    }
  }

  const validUrl = (() => {
    try {
      const url = new URL(value);
      const local = ["localhost", "127.0.0.1"].includes(
        url.hostname
      );

      if (
        url.protocol !== "https:" &&
        !(local && url.protocol === "http:")
      ) {
        return null;
      }

      if (url.username || url.password) return null;

      return url.href;
    } catch {
      return null;
    }
  })();

  async function openWebsite() {
    if (opening || !validUrl || isTelegram) return;

    setOpening(true);
    setError("");
    setSuccess("");

    try {
      const result = await api("/website-auto-login", {
        method: "POST",
        body: {}
      });

      if (
        typeof result?.code !== "string" ||
        !/^[a-f0-9]{64}$/i.test(result.code)
      ) {
        throw new Error("Invalid auto-login code.");
      }

      const target = new URL(validUrl);

      target.search = "";
      target.hash = "sso=" + encodeURIComponent(result.code);

      // Redirect in the current tab after receiving
      // the one-time website login code.
      window.location.assign(target.href);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
        err?.message ||
        "Website auto login failed."
      );
      setOpening(false);
    }
  }
  return (
    <div style={styles.external}>
      <div style={styles.externalIcon}>
        {icons[page]}
      </div>

      <h2 style={{ margin: "0 0 8px" }}>
        {page}
      </h2>

      <p style={styles.muted}>
        {isTelegram
          ? "Manage your Telegram support channel."
          : "Open KHELV CLUB using your linked Website User ID."}
      </p>

      {loading ? (
        <p style={styles.muted}>Loading settings...</p>
      ) : (
        <>
          <form
            onSubmit={save}
            style={{
              maxWidth: 560,
              margin: "22px auto 0",
              textAlign: "left"
            }}
          >
            <label
              htmlFor="support-link"
              style={styles.fieldLabel}
            >
              {isTelegram
                ? "Telegram Username or Link"
                : "Website URL"}
            </label>

            <input
              id="support-link"
              type="text"
              value={draft}
              onChange={e => {
                setDraft(e.target.value);
                setSuccess("");
              }}
              placeholder={
                isTelegram
                  ? "https://t.me/username"
                  : "https://example.com"
              }
              disabled={readOnly || saving}
              maxLength={2048}
              style={{
                ...styles.input,
                width: "100%",
                boxSizing: "border-box"
              }}
            />

            {!readOnly && (
              <button
                type="submit"
                disabled={saving}
                style={{
                  ...styles.primaryLink,
                  border: 0,
                  cursor: saving ? "wait" : "pointer"
                }}
              >
                {saving ? "Saving..." : "Save Link"}
              </button>
            )}

            {readOnly && (
              <p style={styles.muted}>
                Viewer access: read only.
              </p>
            )}
          </form>

          {success && (
            <p role="status" style={{ color: C.green }}>
              {success}
            </p>
          )}

          {error && (
            <p role="alert" style={{ color: C.red }}>
              {error}
            </p>
          )}

          {validUrl ? (
            isTelegram ? (
              <a
                href={validUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  ...styles.primaryLink,
                  marginLeft: 10
                }}
              >
                Open Telegram ↗
              </a>
            ) : (
              <button
                type="button"
                onClick={openWebsite}
                disabled={opening}
                style={{
                  ...styles.primaryLink,
                  marginLeft: 10,
                  border: 0,
                  cursor: opening ? "wait" : "pointer",
                  opacity: opening ? 0.65 : 1
                }}
              >
                {opening
                  ? "Connecting..."
                  : "Go to Website ↗"}
              </button>
            )
          ) : (
            <div style={styles.warning}>
              No valid saved link yet.
            </div>
          )}
        </>
      )}
    </div>
  );
}
function LiveChatPanel({ chats, readOnly, refresh }) {
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = chats.find(c => c.id === selectedId);

  useEffect(() => {
    if (selectedId && !chats.some(c => c.id === selectedId)) {
      setSelectedId(null); setDetail(null);
    }
  }, [chats, selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const load = async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const result = await api(`/support/chats/${selectedId}`);
        if (active) { setDetail(result); setError(""); }
      } catch (err) { if (active) setError(err.message || "Unable to load messages"); }
      finally { if (active && !silent) setLoading(false); }
    };
    load();
    const timer = setInterval(() => load(true), 5000);
    return () => { active = false; clearInterval(timer); };
  }, [selectedId]);

  async function send(event) {
    event.preventDefault();
    if (!draft.trim() || !selectedId || readOnly || busy) return;
    setBusy(true); setError("");
    try {
      await api(`/support/chats/${selectedId}/messages`, {
        method: "POST", body: JSON.stringify({ message: draft.trim() })
      });
      setDraft("");
      setDetail(await api(`/support/chats/${selectedId}`));
      refresh();
    } catch (err) { setError(err.message || "Unable to send message"); }
    finally { setBusy(false); }
  }

  async function toggleStatus() {
    if (!selectedId || readOnly || busy || !detail?.chat) return;
    setBusy(true); setError("");
    try {
      await api(`/support/chats/${selectedId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: detail.chat.status === "open" ? "closed" : "open" })
      });
      setDetail(await api(`/support/chats/${selectedId}`));
      refresh();
    } catch (err) { setError(err.message || "Unable to change status"); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,300px),1fr))", gap: 14 }}>
      <div style={{ display: "grid", gap: 9, alignContent: "start" }}>
        {chats.map(chat => (
          <button key={chat.id} type="button" onClick={() => { setSelectedId(chat.id); setDetail(null); setError(""); }}
            style={{ background: selectedId === chat.id ? C.panel2 : C.panel,
              color: C.text, border: `1px solid ${selectedId === chat.id ? C.blue : C.border}`,
              borderRadius: 12, padding: 15, textAlign: "left", cursor: "pointer" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <strong>{chat.name || chat.nickname || "Member"} · #{chat.id}</strong>
              <StatusBadge status={chat.status} />
            </div>
            <p style={{ color: C.muted, overflowWrap: "anywhere" }}>{chat.last_message || chat.message || "No messages"}</p>
            <small style={{ color: C.muted }}>{formatDate(chat.updated_at)}</small>
          </button>
        ))}
      </div>
      <div style={{ background: C.panel, border: `1px solid ${C.border}`, borderRadius: 14, padding: 15, minHeight: 380 }}>
        {!selectedId ? <Empty title="Select a Chat" description="Choose a conversation to view messages." /> : (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
              <strong>{selected?.name || detail?.chat?.nickname || "Member"} · #{selectedId}</strong>
              {!readOnly && detail?.chat && <button type="button" disabled={busy} onClick={toggleStatus}
                style={styles.smallButton}>{detail.chat.status === "open" ? "Close Chat" : "Reopen Chat"}</button>}
            </div>
            {loading ? <p style={styles.muted}>Loading messages...</p> : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 430, overflowY: "auto", margin: "20px 0" }}>
                {(detail?.messages || []).map(message => (
                  <div key={message.id} style={{ alignSelf: message.sender_type === "admin" ? "flex-end" : "flex-start",
                    maxWidth: "85%", background: message.sender_type === "admin" ? "#294d7c" : C.panel2,
                    padding: "10px 13px", borderRadius: 12, overflowWrap: "anywhere" }}>
                    <small style={{ color: C.muted }}>{message.sender_type === "admin" ? "Admin" : "Member"}</small>
                    <div style={{ whiteSpace: "pre-wrap", margin: "5px 0" }}>{message.message}</div>
                    <small style={{ color: C.muted }}>{formatDate(message.created_at)}</small>
                  </div>
                ))}
                {detail && !detail.messages?.length && <p style={styles.muted}>No messages yet.</p>}
              </div>
            )}
            {error && <p role="alert" style={{ color: C.red }}>{error}</p>}
            {!readOnly && detail?.chat?.status === "open" && (
              <form onSubmit={send} style={{ display: "grid", gap: 10 }}>
                <textarea rows={3} maxLength={5000} value={draft} onChange={e => setDraft(e.target.value)}
                  placeholder="Type a reply..." style={styles.textarea} />
                <button type="submit" disabled={busy || !draft.trim()} style={styles.primaryLink}>
                  {busy ? "Sending..." : "Send Reply"}
                </button>
              </form>
            )}
            {readOnly && <p style={styles.muted}>Viewer access: read only.</p>}
          </>
        )}
      </div>
    </div>
  );
}

export default function Support({
  page = "Customer Service",
  readOnly = false,
  telegramUrl = "",
  websiteUrl = ""
}) {
  const config = PAGES[page];

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!config) return;

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");
      setData([]);

      try {
        const response = await api(config.endpoint);
        const records = Array.isArray(response)
          ? response
          : response?.[config.collection];

        if (!Array.isArray(records)) {
          throw new Error(
            "The support API returned an unexpected response."
          );
        }

        if (!cancelled) setData(records);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.status === 404
              ? "This support API is not available yet. Backend integration is required."
              : err?.message || "Unable to load support data."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [config?.endpoint, reload]);

  useEffect(() => {
    setQuery("");
    setFilter("all");
    setSelected(null);
  }, [page]);

  const filtered = useMemo(() => {
    return data.filter(item => {
      const matchesSearch = [
        item.id,
        item.user_id,
        item.subject,
        item.title,
        item.name,
        item.message,
        item.description,
        item.nickname,
        item.public_id,
        item.category,
        item.admin_reply
      ]
        .filter(v => v != null)
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase());

      const matchesStatus =
        filter === "all" ||
        String(item.status || "").toLowerCase() === filter;

      return matchesSearch && matchesStatus;
    });
  }, [data, query, filter]);

  const statuses = useMemo(() => {
    if (page === "Users Feedback") {
      return ["all", "pending", "reviewed", "resolved"];
    }

    return [
      "all",
      ...new Set(
        data
          .map(item => String(item.status || "").toLowerCase())
          .filter(Boolean)
      )
    ];
  }, [data, page]);

  const pendingCount = data.filter(item =>
    ["pending", "open"].includes(
      String(item.status || "").toLowerCase()
    )
  ).length;

  const reviewedCount = data.filter(item =>
    String(item.status || "").toLowerCase() === "reviewed"
  ).length;

  const resolvedCount = data.filter(item =>
    ["resolved", "closed"].includes(
      String(item.status || "").toLowerCase()
    )
  ).length;

  if (
    !config &&
    !["Telegram", "Go to Website"].includes(page)
  ) {
    return (
      <Empty
        title="Unknown Support Page"
        description="This support module is not available."
      />
    );
  }

  const isFeedback = page === "Users Feedback";

  const statItems = [
    {
      label: "Total Records",
      value: data.length,
      color: C.blue,
      icon: "▤"
    },
    {
      label: "Pending",
      value: pendingCount,
      color: C.yellow,
      icon: "◷"
    },
    ...(isFeedback
      ? [{
          label: "Reviewed",
          value: reviewedCount,
          color: C.blue,
          icon: "◉"
        }]
      : []),
    {
      label: "Resolved",
      value: resolvedCount,
      color: C.green,
      icon: "✓"
    }
  ];

  return (
    <section style={styles.container}>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div style={styles.icon}>
            {icons[page] || "◈"}
          </div>

          <div style={{ minWidth: 0 }}>
            <div style={styles.eyebrow}>
              KHELV CLUB · SUPPORT CENTER
            </div>

            <h2 style={styles.heading}>{page}</h2>

            <p style={styles.muted}>
              {config?.subtitle || "Support and external resources"}
            </p>
          </div>
        </div>

        {config && (
          <button
            type="button"
            style={styles.refresh}
            disabled={loading}
            onClick={() => setReload(n => n + 1)}
          >
            {loading ? "Loading..." : "↻ Refresh"}
          </button>
        )}
      </div>

      {!config ? (
        <ExternalPage
          page={page}
          readOnly={readOnly}
        />
      ) : (
        <>
          <div style={styles.stats}>
            {statItems.map(stat => (
              <div key={stat.label} style={styles.stat}>
                <div style={styles.statTop}>
                  <span style={styles.statLabel}>
                    {stat.label}
                  </span>
                  <span
                    style={{
                      ...styles.statIcon,
                      color: stat.color,
                      background: `${stat.color}16`
                    }}
                  >
                    {stat.icon}
                  </span>
                </div>

                <strong style={styles.statNumber}>
                  {error ? "—" : stat.value}
                </strong>

                <div
                  style={{
                    ...styles.statAccent,
                    background: stat.color
                  }}
                />
              </div>
            ))}
          </div>

          <div style={styles.toolbar}>
            <div style={styles.searchWrap}>
              <span style={styles.searchIcon}>⌕</span>
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={
                  isFeedback
                    ? "Search feedback, member, ID..."
                    : "Search records..."
                }
                aria-label="Search support records"
                style={styles.input}
              />
            </div>

            <select
              value={filter}
              onChange={e => setFilter(e.target.value)}
              aria-label="Filter by status"
              style={styles.select}
            >
              {statuses.map(status => (
                <option key={status} value={status}>
                  {status === "all"
                    ? "All Statuses"
                    : status.charAt(0).toUpperCase() +
                      status.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.resultBar}>
            <span>
              Showing <strong>{filtered.length}</strong> of{" "}
              <strong>{data.length}</strong> records
            </span>

            {readOnly && (
              <span style={styles.viewerTag}>
                ◉ View-only access
              </span>
            )}
          </div>

          {loading ? (
            <Empty
              title="Loading Records"
              description="Fetching support information..."
            />
          ) : error ? (
            <div role="alert" style={styles.error}>
              <strong>Unable to load records</strong>
              <p>{error}</p>
              <button
                type="button"
                style={styles.smallButton}
                onClick={() => setReload(n => n + 1)}
              >
                Try Again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <Empty
              title="No Records Found"
              description={
                data.length
                  ? "Try changing your search or status filter."
                  : "No support records are available."
              }
            />
          ) : page === "Live Chat" ? (
            <LiveChatPanel chats={filtered} readOnly={readOnly} refresh={() => setReload(n => n + 1)} />
          ) : (
            <div style={styles.list}>
              {filtered.map((item, index) =>
                isFeedback ? (
                  <FeedbackCard
                    key={item.id ?? index}
                    item={item}
                    readOnly={readOnly}
                    onView={item => {
                      setSelected({ item, readOnly: true });
                    }}
                    onEdit={item => {
                      if (!readOnly) {
                        setSelected({ item, readOnly: false });
                      }
                    }}
                  />
                ) : (
                  <RecordCard
                    key={item.id ?? index}
                    item={item}
                    type={page}
                  />
                )
              )}
            </div>
          )}
        </>
      )}

      <div style={styles.footer}>
        KHELV CLUB · Admin Support Management
      </div>

      {isFeedback && selected && (
        <FeedbackModal
          key={`${selected.item.id}-${selected.readOnly}`}
          item={selected.item}
          readOnly={readOnly || selected.readOnly}
          onClose={() => setSelected(null)}
          onSaved={() => {
            setSelected(null);
            setReload(n => n + 1);
          }}
        />
      )}
    </section>
  );
}

const styles = {
  container: {
    background: C.bg,
    color: C.text,
    border: `1px solid ${C.border}`,
    borderRadius: 18,
    padding: "clamp(12px, 2vw, 22px)",
    width: "100%",
    boxSizing: "border-box",
    minWidth: 0,
    fontFamily: "inherit"
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 18
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    minWidth: 0
  },

  icon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    background: "linear-gradient(135deg,#304f9e,#4e3f99)",
    color: "#fff",
    display: "grid",
    placeItems: "center",
    fontSize: 23,
    flexShrink: 0
  },

  eyebrow: {
    color: C.blue,
    fontSize: 10,
    fontWeight: 750,
    letterSpacing: 1.1
  },

  heading: {
    margin: "4px 0",
    fontSize: 21,
    fontWeight: 800
  },

  muted: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 1.6,
    margin: "4px 0"
  },

  refresh: {
    background: C.panel2,
    color: C.text,
    border: `1px solid ${C.border}`,
    borderRadius: 9,
    padding: "9px 13px",
    cursor: "pointer",
    fontSize: 12
  },

  stats: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(min(100%,170px),1fr))",
    gap: 10,
    marginBottom: 17
  },

  stat: {
    position: "relative",
    overflow: "hidden",
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderRadius: 12,
    padding: "14px 15px",
    display: "grid",
    gap: 5,
    minHeight: 84,
    boxSizing: "border-box"
  },

  statTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8
  },

  statLabel: {
    color: C.muted,
    fontSize: 11,
    fontWeight: 650
  },

  statIcon: {
    width: 27,
    height: 27,
    borderRadius: 8,
    display: "grid",
    placeItems: "center",
    fontSize: 15
  },

  statNumber: {
    fontSize: 25,
    fontWeight: 800,
    lineHeight: 1.2,
    color: C.text
  },

  statAccent: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    opacity: 0.8
  },

  toolbar: {
    display: "flex",
    alignItems: "stretch",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 12
  },

  searchWrap: {
    position: "relative",
    flex: "1 1 260px",
    minWidth: 0
  },

  searchIcon: {
    position: "absolute",
    left: 13,
    top: "50%",
    transform: "translateY(-50%)",
    color: C.muted,
    fontSize: 23,
    pointerEvents: "none"
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    background: "#101e3b",
    border: `1px solid ${C.border}`,
    borderRadius: 10,
    color: C.text,
    padding: "12px 14px 12px 39px",
    fontSize: 12,
    outlineColor: C.blue
  },

  select: {
    background: "#101e3b",
    border: `1px solid ${C.border}`,
    borderRadius: 10,
    color: C.text,
    padding: "11px 13px",
    fontSize: 12,
    outlineColor: C.blue
  },

  resultBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    color: C.muted,
    fontSize: 11,
    padding: "0 2px",
    marginBottom: 12
  },

  viewerTag: {
    color: "#b5c9ff",
    background: "#273657",
    border: "1px solid #354c78",
    borderRadius: 7,
    padding: "6px 10px",
    fontSize: 11
  },

  list: {
    display: "grid",
    gap: 10
  },

  feedbackCard: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderRadius: 13,
    padding: "15px 17px",
    minWidth: 0,
    boxSizing: "border-box"
  },

  feedbackTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10
  },

  feedbackId: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 7,
    color: C.muted,
    fontSize: 10,
    fontWeight: 650
  },

  dot: {
    color: "#566989"
  },

  feedbackTitle: {
    margin: "7px 0 0",
    color: C.text,
    fontSize: 16,
    lineHeight: 1.35,
    fontWeight: 750,
    overflowWrap: "anywhere"
  },

  feedbackBody: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 13
  },

  memberInline: {
    display: "flex",
    alignItems: "center",
    gap: 10,
    minWidth: 0
  },

  avatar: {
    width: 34,
    height: 34,
    borderRadius: 10,
    display: "grid",
    placeItems: "center",
    background: "linear-gradient(135deg,#375da4,#6354a7)",
    color: "#fff",
    fontWeight: 800,
    fontSize: 13,
    flexShrink: 0
  },

  memberName: {
    fontSize: 12,
    color: C.text,
    overflowWrap: "anywhere"
  },

  feedbackInfo: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    flexWrap: "wrap"
  },

  categoryTag: {
    display: "inline-flex",
    alignItems: "center",
    background: "#263957",
    border: "1px solid #365077",
    color: "#c8d7ff",
    padding: "6px 10px",
    borderRadius: 7,
    fontSize: 11,
    textTransform: "capitalize"
  },

  rating: {
    color: "#ffcf69",
    fontSize: 16,
    letterSpacing: 1
  },

  feedbackExcerpt: {
    color: "#c1cde5",
    fontSize: 12,
    lineHeight: 1.6,
    margin: "12px 0",
    overflowWrap: "anywhere",
    whiteSpace: "pre-wrap",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden"
  },

  feedbackFooter: {
    borderTop: "1px solid #293b5d",
    paddingTop: 11,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10
  },

  replyIndicator: {
    color: C.muted,
    fontSize: 11,
    display: "flex",
    alignItems: "center",
    gap: 6
  },

  feedbackActions: {
    display: "flex",
    gap: 8,
    flexWrap: "wrap"
  },

  smallButton: {
    background: "#293e71",
    border: "1px solid #48619b",
    borderRadius: 8,
    color: "#e8efff",
    padding: "8px 13px",
    cursor: "pointer",
    fontSize: 11,
    fontWeight: 650
  },

  primaryButton: {
    background: "linear-gradient(115deg,#385ddb,#7042ce)",
    border: "none",
    borderRadius: 8,
    color: "#fff",
    padding: "9px 15px",
    cursor: "pointer",
    fontSize: 11,
    fontWeight: 750
  },

  record: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderRadius: 13,
    padding: 16,
    minWidth: 0
  },

  recordTop: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12
  },

  recordTitle: {
    fontSize: 15,
    fontWeight: 750,
    overflowWrap: "anywhere"
  },

  recordMeta: {
    color: C.muted,
    fontSize: 11,
    marginTop: 5,
    lineHeight: 1.5
  },

  description: {
    color: "#c1cde5",
    fontSize: 12,
    lineHeight: 1.7,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere"
  },

  details: {
    background: "#111d36",
    borderRadius: 10,
    padding: 14,
    marginTop: 12,
    display: "grid",
    gap: 10
  },

  detailRow: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    borderBottom: "1px solid #293a58",
    paddingBottom: 8
  },

  detailValue: {
    color: C.text,
    fontSize: 12,
    overflowWrap: "anywhere"
  },

  empty: {
    display: "grid",
    justifyItems: "center",
    gap: 6,
    textAlign: "center",
    padding: "45px 16px",
    background: C.panel,
    border: `1px dashed ${C.border}`,
    borderRadius: 12
  },

  error: {
    padding: 15,
    background: "#35233c",
    border: "1px solid #78435a",
    borderRadius: 10,
    color: "#ffd5df",
    fontSize: 12,
    marginTop: 12
  },

  modalBackdrop: {
    position: "fixed",
    inset: 0,
    zIndex: 9999,
    background: "rgba(3,8,20,.82)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    boxSizing: "border-box"
  },

  modal: {
    width: "100%",
    maxWidth: 610,
    maxHeight: "92vh",
    overflowY: "auto",
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderRadius: 17,
    boxShadow: "0 25px 90px rgba(0,0,0,.5)",
    color: C.text,
    boxSizing: "border-box"
  },

  modalHeader: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    padding: "19px 20px",
    borderBottom: `1px solid ${C.border}`,
    background: "linear-gradient(120deg,#1c315a,#1c2548)"
  },

  modalTitle: {
    fontSize: 20,
    margin: "7px 0",
    color: C.text
  },

  closeButton: {
    width: 32,
    height: 32,
    background: C.panel2,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    color: C.text,
    fontSize: 22,
    cursor: "pointer",
    flexShrink: 0
  },

  modalBody: {
    padding: "17px 20px"
  },

  modalMember: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14
  },

  modalTags: {
    display: "flex",
    gap: 10,
    alignItems: "center",
    flexWrap: "wrap",
    marginBottom: 14
  },

  originalMessage: {
    background: "#111d36",
    border: "1px solid #2d4264",
    borderRadius: 11,
    padding: 15,
    overflowWrap: "anywhere"
  },

  sectionLabel: {
    color: C.blue,
    fontSize: 10,
    letterSpacing: 1,
    fontWeight: 800
  },

  messageTitle: {
    fontSize: 15,
    margin: "9px 0"
  },

  fullMessage: {
    color: "#d4dff4",
    fontSize: 12,
    lineHeight: 1.8,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
    marginBottom: 0
  },

  replyBox: {
    background: "#152f37",
    border: "1px solid #2c615c",
    borderRadius: 11,
    padding: 14,
    marginTop: 12
  },

  detailGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(min(100%,180px),1fr))",
    gap: 10,
    marginTop: 13
  },

  detailLabel: {
    display: "block",
    color: C.muted,
    fontSize: 10,
    marginBottom: 5
  },

  editor: {
    borderTop: `1px solid ${C.border}`,
    marginTop: 18,
    paddingTop: 17
  },

  fieldLabel: {
    display: "block",
    fontSize: 12,
    color: "#dbe6ff",
    fontWeight: 700,
    margin: "14px 0 8px"
  },

  textarea: {
    width: "100%",
    boxSizing: "border-box",
    resize: "vertical",
    background: "#101e3b",
    color: C.text,
    border: `1px solid ${C.border}`,
    borderRadius: 10,
    padding: 13,
    fontSize: 12,
    lineHeight: 1.6,
    fontFamily: "inherit",
    outlineColor: C.blue
  },

  charCount: {
    color: C.muted,
    fontSize: 10,
    textAlign: "right",
    marginTop: 6
  },

  modalActions: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 10,
    padding: "14px 20px",
    borderTop: `1px solid ${C.border}`,
    background: "#14203b"
  },

  cancelButton: {
    background: C.panel2,
    border: `1px solid ${C.border}`,
    color: C.text,
    borderRadius: 8,
    padding: "9px 15px",
    cursor: "pointer",
    fontSize: 12
  },

  external: {
    background: C.panel,
    border: `1px solid ${C.border}`,
    borderRadius: 15,
    textAlign: "center",
    padding: "45px 18px"
  },

  externalIcon: {
    width: 65,
    height: 65,
    borderRadius: 17,
    display: "grid",
    placeItems: "center",
    margin: "0 auto 15px",
    background: "#293f70",
    fontSize: 30,
    color: "#b5c9ff"
  },

  primaryLink: {
    display: "inline-block",
    padding: "12px 22px",
    background: "linear-gradient(115deg,#385ddb,#7042ce)",
    color: "#fff",
    textDecoration: "none",
    borderRadius: 10,
    fontWeight: 700,
    marginTop: 14
  },

  warning: {
    background: "#3a3041",
    color: "#ffd8a6",
    padding: 13,
    borderRadius: 10,
    marginTop: 17,
    fontSize: 12
  },

  footer: {
    color: "#7186af",
    fontSize: 10,
    textAlign: "center",
    marginTop: 20
  }
};
