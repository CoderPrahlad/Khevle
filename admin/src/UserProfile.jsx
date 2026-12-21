
import React, { useState } from "react";

const COLORS = {
  bg: "#101b35",
  panel: "#172645",
  border: "#2b3e63",
  text: "#edf3ff",
  muted: "#9eb2d5",
  blue: "#6c8dff",
  green: "#4cdeb1",
};

const sections = [
  { key: "logins", title: "Login History", icon: "◷" },
  { key: "practice", title: "Practice History", icon: "◈" },
  { key: "predictions", title: "Predictions", icon: "◎" },
  { key: "tickets", title: "Support Tickets", icon: "▤" },
  { key: "records", title: "Transaction Records", icon: "▣" },
];

const label = (key) =>
  String(key)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

function displayValue(value, key = "") {
  if (value === null || value === undefined || value === "")
    return "—";

  if (typeof value === "boolean")
    return value ? "Yes" : "No";

  if (Array.isArray(value))
    return value.map((v) => displayValue(v)).join(", ");

  if (typeof value === "object")
    return JSON.stringify(value);

  if (
    (key.endsWith("_at") || key.endsWith("_date")) &&
    typeof value === "string"
  ) {
    const d = new Date(value);

    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }

  return String(value);
}

function DetailCard({ title, value, icon }) {
  return (
    <div style={styles.detailCard}>
      <div style={styles.detailIcon}>{icon}</div>
      <div style={{ minWidth: 0 }}>
        <div style={styles.detailLabel}>{title}</div>
        <div style={styles.detailValue}>{value}</div>
      </div>
    </div>
  );
}

function RecordSection({ title, icon, data }) {
  const [expanded, setExpanded] = useState(false);
  const rows = Array.isArray(data)
    ? data
    : data && typeof data === "object"
      ? [data]
      : [];

  return (
    <div style={styles.recordSection}>
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        style={styles.sectionButton}
      >
        <span style={styles.sectionLeft}>
          <span style={styles.sectionIcon}>{icon}</span>
          <span>{title}</span>
          <span style={styles.count}>{rows.length}</span>
        </span>
        <span style={{ color: COLORS.muted }}>
          {expanded ? "⌃" : "⌄"}
        </span>
      </button>

      {expanded && (
        <div style={styles.recordBody}>
          {rows.length === 0 ? (
            <div style={styles.empty}>
              No records available
            </div>
          ) : (
            rows.map((record, index) => (
              <div key={index} style={styles.recordCard}>
                {record &&
                typeof record === "object" &&
                !Array.isArray(record) ? (
                  Object.entries(record).map(([key, value]) => (
                    <div key={key} style={styles.recordRow}>
                      <span style={styles.recordKey}>
                        {label(key)}
                      </span>
                      <span style={styles.recordValue}>
                        {displayValue(value, key)}
                      </span>
                    </div>
                  ))
                ) : (
                  <div style={styles.recordValue}>
                    {displayValue(record)}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function UserProfile({
  data,
  onClose,
}) {
  if (!data) return null;

  const user = data.profile || {};
  const name = user.nickname || "KHELV Member";
  const initial = name.charAt(0).toUpperCase();

  const balance =
    user.wallet_balance ??
    user.balance ??
    user.demo_balance;

  const balanceText =
    balance === null ||
    balance === undefined ||
    balance === ""
      ? "Not Available"
      : `₹${Number(balance).toLocaleString("en-IN", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`;

  const status = String(user.status || "unknown");
  const isActive = status.toLowerCase() === "active";

  return (
    <section style={styles.container}>
      <div style={styles.topbar}>
        <div>
          <div style={styles.eyebrow}>
            MEMBER MANAGEMENT
          </div>
          <h2 style={styles.heading}>User Profile</h2>
          <p style={styles.subtitle}>
            View member information and activity
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          style={styles.closeButton}
        >
          ✕ Close Profile
        </button>
      </div>

      <div style={styles.hero}>
        <div style={styles.heroContent}>
          <div style={styles.avatar}>{initial}</div>

          <div style={{ minWidth: 0 }}>
            <h3 style={styles.name}>{name}</h3>

            <div style={styles.uid}>
              UID: {user.public_id || "—"}
            </div>

            <div
              style={{
                ...styles.status,
                background: isActive
                  ? "#124a3e"
                  : "#4d3045",
                color: isActive
                  ? "#78f4c8"
                  : "#ffb0c2",
              }}
            >
              <span>●</span> {label(status)}
            </div>
          </div>
        </div>

        <div style={styles.balanceCard}>
          <div style={styles.balanceLabel}>
            WALLET BALANCE
          </div>
          <div style={styles.balanceAmount}>
            {balanceText}
          </div>
          <div style={styles.balanceFoot}>
            Member wallet overview
          </div>
        </div>
      </div>

      <div style={styles.sectionHeading}>
        Account Information
      </div>

      <div style={styles.infoGrid}>
        <DetailCard
          title="User ID"
          value={user.public_id || "—"}
          icon="◈"
        />

        <DetailCard
          title="Mobile"
          value={user.mobile || "—"}
          icon="☎"
        />

        <DetailCard
          title="Account Status"
          value={label(status)}
          icon="✓"
        />

        <DetailCard
          title="Registered On"
          value={displayValue(
            user.created_at,
            "created_at"
          )}
          icon="▦"
        />

        <DetailCard
          title="Last Login"
          value={displayValue(
            user.last_login_at,
            "last_login_at"
          )}
          icon="◷"
        />

        <DetailCard
          title="Nickname"
          value={name}
          icon="♙"
        />
      </div>

      <div style={styles.sectionHeading}>
        Activity & Records
      </div>

      <div style={styles.sections}>
        {sections.map((section) => (
          <RecordSection
            key={section.key}
            title={section.title}
            icon={section.icon}
            data={data[section.key]}
          />
        ))}
      </div>

      <div style={styles.footer}>
        KHELV CLUB · Member Administration
      </div>
    </section>
  );
}

const styles = {
  container: {
    background: COLORS.bg,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 20,
    padding: "clamp(14px, 2.5vw, 26px)",
    color: COLORS.text,
    margin: "18px 0",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    overflowWrap: "anywhere",
  },

  topbar: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 24,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: 700,
    color: COLORS.blue,
    letterSpacing: 1.5,
  },

  heading: {
    fontSize: 24,
    fontWeight: 750,
    margin: "7px 0",
    color: COLORS.text,
  },

  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    margin: 0,
  },

  closeButton: {
    border: "1px solid #435783",
    background: "#24365b",
    color: "#eaf0ff",
    borderRadius: 11,
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 600,
  },

  hero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 20,
    background:
      "linear-gradient(120deg,#223966,#172745 70%)",
    border: "1px solid #364e7a",
    borderRadius: 18,
    padding: 22,
    marginBottom: 24,
  },

  heroContent: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 18,
    minWidth: 0,
  },

  avatar: {
    width: 76,
    height: 76,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    background:
      "linear-gradient(135deg,#518bff,#8057db)",
    border: "3px solid #8baaff",
    fontSize: 30,
    fontWeight: 800,
    flexShrink: 0,
  },

  name: {
    margin: "0 0 7px",
    fontSize: 23,
    color: COLORS.text,
  },

  uid: {
    fontSize: 13,
    color: "#afc5ed",
    marginBottom: 11,
  },

  status: {
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
    borderRadius: 30,
    padding: "6px 12px",
    fontSize: 12,
    fontWeight: 700,
  },

  balanceCard: {
    background: "#0e1b37",
    border: "1px solid #354d78",
    padding: "18px 22px",
    borderRadius: 15,
    minWidth: 200,
    maxWidth: "100%",
    boxSizing: "border-box",
  },

  balanceLabel: {
    fontSize: 11,
    fontWeight: 700,
    color: "#a9bfe8",
    letterSpacing: 1,
  },

  balanceAmount: {
    fontSize: 27,
    fontWeight: 800,
    color: COLORS.green,
    margin: "9px 0",
    overflowWrap: "anywhere",
  },

  balanceFoot: {
    fontSize: 11,
    color: COLORS.muted,
  },

  sectionHeading: {
    fontSize: 16,
    fontWeight: 750,
    margin: "23px 0 14px",
    color: COLORS.text,
  },

  infoGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(min(100%,220px),1fr))",
    gap: 12,
  },

  detailCard: {
    display: "flex",
    alignItems: "center",
    gap: 13,
    background: COLORS.panel,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 13,
    padding: "17px 15px",
    minWidth: 0,
  },

  detailIcon: {
    width: 39,
    height: 39,
    borderRadius: 11,
    background: "#293f70",
    color: "#a6bfff",
    display: "grid",
    placeItems: "center",
    fontSize: 20,
    flexShrink: 0,
  },

  detailLabel: {
    fontSize: 12,
    color: COLORS.muted,
    marginBottom: 7,
  },

  detailValue: {
    fontSize: 14,
    fontWeight: 650,
    color: COLORS.text,
    overflowWrap: "anywhere",
  },

  sections: {
    display: "grid",
    gap: 10,
  },

  recordSection: {
    background: COLORS.panel,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 13,
    overflow: "hidden",
  },

  sectionButton: {
    width: "100%",
    padding: "16px",
    border: 0,
    borderRadius: 0,
    background: "transparent",
    color: COLORS.text,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    textAlign: "left",
    cursor: "pointer",
    fontWeight: 650,
  },

  sectionLeft: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },

  sectionIcon: {
    fontSize: 19,
    color: COLORS.blue,
  },

  count: {
    background: "#304675",
    color: "#c7d7ff",
    borderRadius: 20,
    padding: "3px 9px",
    fontSize: 11,
  },

  recordBody: {
    padding: 14,
    borderTop: `1px solid ${COLORS.border}`,
    display: "grid",
    gap: 10,
  },

  recordCard: {
    background: "#111e38",
    border: "1px solid #2b3d60",
    borderRadius: 10,
    padding: 14,
    minWidth: 0,
  },

  recordRow: {
    display: "flex",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 10,
    padding: "8px 0",
    borderBottom: "1px solid #293955",
  },

  recordKey: {
    fontSize: 12,
    color: COLORS.muted,
  },

  recordValue: {
    fontSize: 12,
    color: COLORS.text,
    overflowWrap: "anywhere",
    textAlign: "right",
    maxWidth: "100%",
  },

  empty: {
    textAlign: "center",
    padding: 24,
    color: COLORS.muted,
    fontSize: 13,
  },

  footer: {
    textAlign: "center",
    marginTop: 25,
    color: "#7288b1",
    fontSize: 11,
  },
};
