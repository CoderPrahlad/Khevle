-- The viewer identity is permanent. Disabling access keeps the demo ledger linked.
CREATE TABLE IF NOT EXISTS club_viewers (
  user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  admin_id INT UNSIGNED NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (admin_id) REFERENCES admins(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep previously shared alphanumeric links in users.referral_code.
CREATE TABLE IF NOT EXISTS club_invite_codes (
  user_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  code VARCHAR(12) NOT NULL UNIQUE,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO admin_roles (name,label) VALUES ('club_viewer','Read-only viewer');
