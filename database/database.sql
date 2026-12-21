-- =====================================================================
-- KHELV CLUB — database.sql  (MySQL 8 / MariaDB 10.4+)
-- Safe to re-run: CREATE TABLE IF NOT EXISTS + INSERT IGNORE seeds.
-- Money = DECIMAL(14,2). All wallet changes go through wallet_ledger.
-- =====================================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ---------- ADMIN ACCESS ----------
CREATE TABLE IF NOT EXISTS admin_roles (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(50)  NOT NULL UNIQUE,
  label       VARCHAR(100) NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_permissions (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  role_id     INT UNSIGNED NOT NULL,
  permission  VARCHAR(80)  NOT NULL,
  UNIQUE KEY uq_role_perm (role_id, permission),
  CONSTRAINT fk_perm_role FOREIGN KEY (role_id) REFERENCES admin_roles(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admins (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(190) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role_id        INT UNSIGNED NOT NULL,
  status         ENUM('active','disabled') NOT NULL DEFAULT 'active',
  totp_secret_enc TEXT NULL,
  last_login_at  DATETIME NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_admin_role (role_id),
  CONSTRAINT fk_admin_role FOREIGN KEY (role_id) REFERENCES admin_roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- USERS ----------
CREATE TABLE IF NOT EXISTS users (
  id                  BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  public_id           CHAR(10)     NOT NULL UNIQUE,          -- shown to user (unique user ID)
  mobile              VARCHAR(15)  NOT NULL UNIQUE,
  country_code        VARCHAR(5)   NOT NULL DEFAULT '+91',
  password_hash       VARCHAR(255) NOT NULL,
  nickname            VARCHAR(50)  NULL,
  avatar_url          VARCHAR(255) NULL,
  referral_code       VARCHAR(12)  NOT NULL UNIQUE,
  referred_by         BIGINT UNSIGNED NULL,
  date_of_birth       DATE NULL,
  status              ENUM('active','blocked','self_excluded','closed') NOT NULL DEFAULT 'active',
  block_reason        VARCHAR(255) NULL,
  mobile_verified_at  DATETIME NULL,
  last_login_at       DATETIME NULL,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_users_status (status),
  KEY idx_users_created (created_at),
  KEY idx_users_referred_by (referred_by),
  CONSTRAINT fk_users_referred_by FOREIGN KEY (referred_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id      BIGINT UNSIGNED NOT NULL,
  token_hash   CHAR(64) NOT NULL UNIQUE,                     -- sha256 of refresh token
  device_name  VARCHAR(120) NULL,
  ip_address   VARCHAR(45)  NULL,
  user_agent   VARCHAR(255) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NULL,
  expires_at   DATETIME NOT NULL,
  revoked_at   DATETIME NULL,
  KEY idx_sess_user (user_id, revoked_at),
  CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_history (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NULL,
  mobile      VARCHAR(15) NULL,
  success     TINYINT(1) NOT NULL,
  reason      VARCHAR(100) NULL,
  ip_address  VARCHAR(45) NULL,
  user_agent  VARCHAR(255) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_login_user (user_id, created_at),
  CONSTRAINT fk_login_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_kyc (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL UNIQUE,
  status          ENUM('not_submitted','pending','verified','rejected') NOT NULL DEFAULT 'not_submitted',
  full_name       VARCHAR(120) NULL,
  date_of_birth   DATE NULL,
  age_verified    TINYINT(1) NOT NULL DEFAULT 0,
  doc_type        VARCHAR(30) NULL,
  doc_last4       VARCHAR(4)  NULL,                          -- never store full ID numbers in clear
  doc_file_ref    VARCHAR(255) NULL,                         -- private storage path
  reject_reason   VARCHAR(255) NULL,
  reviewed_by     INT UNSIGNED NULL,
  reviewed_at     DATETIME NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_kyc_status (status),
  CONSTRAINT fk_kyc_user  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_kyc_admin FOREIGN KEY (reviewed_by) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS responsible_gaming_limits (
  id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id               BIGINT UNSIGNED NOT NULL UNIQUE,
  daily_deposit_limit   DECIMAL(14,2) NULL,
  weekly_deposit_limit  DECIMAL(14,2) NULL,
  monthly_deposit_limit DECIMAL(14,2) NULL,
  daily_loss_limit      DECIMAL(14,2) NULL,
  session_minutes_limit INT UNSIGNED NULL,
  self_excluded_until   DATETIME NULL,
  closed_at             DATETIME NULL,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rg_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- WALLET ----------
CREATE TABLE IF NOT EXISTS wallets (
  id             BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        BIGINT UNSIGNED NOT NULL UNIQUE,
  balance        DECIMAL(14,2) NOT NULL DEFAULT 0.00,        -- withdrawable/main
  bonus_balance  DECIMAL(14,2) NOT NULL DEFAULT 0.00,        -- promotional
  version        INT UNSIGNED NOT NULL DEFAULT 0,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_wallet_balance CHECK (balance >= 0 AND bonus_balance >= 0),
  CONSTRAINT fk_wallet_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Append-only: application code must only INSERT here (never UPDATE/DELETE).
CREATE TABLE IF NOT EXISTS wallet_ledger (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  txn_id           CHAR(36) NOT NULL UNIQUE,                 -- UUID
  idempotency_key  VARCHAR(120) NOT NULL UNIQUE,             -- same key twice = same txn
  wallet_id        BIGINT UNSIGNED NOT NULL,
  user_id          BIGINT UNSIGNED NOT NULL,
  bucket           ENUM('main','bonus') NOT NULL DEFAULT 'main',
  direction        ENUM('credit','debit') NOT NULL,
  type             ENUM('deposit','withdrawal','withdrawal_refund','bet','win','refund','bonus','referral','adjustment') NOT NULL,
  amount           DECIMAL(14,2) NOT NULL,
  balance_after    DECIMAL(14,2) NOT NULL,
  ref_type         VARCHAR(30) NULL,
  ref_id           VARCHAR(64) NULL,
  note             VARCHAR(255) NULL,
  admin_id         INT UNSIGNED NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ledger_user (user_id, created_at),
  KEY idx_ledger_wallet (wallet_id, id),
  KEY idx_ledger_ref (ref_type, ref_id),
  CONSTRAINT chk_ledger_amount CHECK (amount > 0),
  CONSTRAINT fk_ledger_wallet FOREIGN KEY (wallet_id) REFERENCES wallets(id),
  CONSTRAINT fk_ledger_user   FOREIGN KEY (user_id)   REFERENCES users(id),
  CONSTRAINT fk_ledger_admin  FOREIGN KEY (admin_id)  REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- PAYMENTS ----------
CREATE TABLE IF NOT EXISTS payment_providers (
  id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code               VARCHAR(40) NOT NULL UNIQUE,
  name               VARCHAR(100) NOT NULL,
  mode               ENUM('sandbox','live') NOT NULL DEFAULT 'sandbox',
  status             ENUM('active','inactive') NOT NULL DEFAULT 'inactive',
  credentials_enc    TEXT NULL,                              -- encrypted by app; real keys live in .env
  webhook_secret_enc TEXT NULL,
  config             JSON NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS deposits (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  order_id         VARCHAR(64) NOT NULL UNIQUE,
  user_id          BIGINT UNSIGNED NOT NULL,
  provider_id      INT UNSIGNED NOT NULL,
  amount           DECIMAL(14,2) NOT NULL,
  status           ENUM('created','pending','success','failed','rejected','expired') NOT NULL DEFAULT 'created',
  gateway_txn_id   VARCHAR(100) NULL,
  idempotency_key  VARCHAR(120) NULL UNIQUE,
  ledger_txn_id    CHAR(36) NULL,
  reviewed_by      INT UNSIGNED NULL,
  failure_reason   VARCHAR(255) NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dep_gateway (provider_id, gateway_txn_id),   -- duplicate payment protection
  KEY idx_dep_user (user_id, created_at),
  KEY idx_dep_status (status, created_at),
  CONSTRAINT chk_dep_amount CHECK (amount > 0),
  CONSTRAINT fk_dep_user     FOREIGN KEY (user_id)     REFERENCES users(id),
  CONSTRAINT fk_dep_provider FOREIGN KEY (provider_id) REFERENCES payment_providers(id),
  CONSTRAINT fk_dep_admin    FOREIGN KEY (reviewed_by) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS withdrawals (
  id                    BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id            VARCHAR(64) NOT NULL UNIQUE,
  user_id               BIGINT UNSIGNED NOT NULL,
  provider_id           INT UNSIGNED NULL,
  amount                DECIMAL(14,2) NOT NULL,
  status                ENUM('pending','approved','processing','paid','rejected','failed','cancelled') NOT NULL DEFAULT 'pending',
  payout_method         VARCHAR(20) NULL,                    -- upi / bank
  payout_account_masked VARCHAR(40) NULL,
  payout_details_enc    TEXT NULL,                           -- encrypted by app (AES-GCM)
  gateway_txn_id        VARCHAR(100) NULL,
  idempotency_key       VARCHAR(120) NULL UNIQUE,
  hold_ledger_txn_id    CHAR(36) NULL,
  reviewed_by           INT UNSIGNED NULL,
  reviewed_at           DATETIME NULL,
  reject_reason         VARCHAR(255) NULL,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_wd_user (user_id, created_at),
  KEY idx_wd_status (status, created_at),
  CONSTRAINT chk_wd_amount CHECK (amount > 0),
  CONSTRAINT fk_wd_user     FOREIGN KEY (user_id)     REFERENCES users(id),
  CONSTRAINT fk_wd_provider FOREIGN KEY (provider_id) REFERENCES payment_providers(id) ON DELETE SET NULL,
  CONSTRAINT fk_wd_admin    FOREIGN KEY (reviewed_by) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_callbacks (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id      INT UNSIGNED NOT NULL,
  event_id         VARCHAR(120) NOT NULL,                    -- provider's unique event/txn id
  payload          JSON NOT NULL,
  signature_valid  TINYINT(1) NOT NULL DEFAULT 0,
  processed        TINYINT(1) NOT NULL DEFAULT 0,
  process_result   VARCHAR(255) NULL,
  ip_address       VARCHAR(45) NULL,
  received_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_cb_event (provider_id, event_id),            -- replayed webhook = rejected
  CONSTRAINT fk_cb_provider FOREIGN KEY (provider_id) REFERENCES payment_providers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- GAMES ----------
CREATE TABLE IF NOT EXISTS game_providers (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code             VARCHAR(40) NOT NULL UNIQUE,
  name             VARCHAR(100) NOT NULL,
  mode             ENUM('sandbox','live') NOT NULL DEFAULT 'sandbox',
  status           ENUM('active','inactive','maintenance') NOT NULL DEFAULT 'inactive',
  api_base_url     VARCHAR(255) NULL,
  credentials_enc  TEXT NULL,
  config           JSON NULL,
  last_health_at   DATETIME NULL,
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Same schema used by the existing Account withdrawal history on first access.
CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  method VARCHAR(16) NOT NULL,
  upi_id VARCHAR(128) NULL,
  account_number VARCHAR(32) NULL,
  ifsc_code VARCHAR(16) NULL,
  account_holder VARCHAR(100) NULL,
  trc20_address CHAR(34) CHARACTER SET ascii COLLATE ascii_bin NULL,
  usdt_amount DECIMAL(12,6) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  admin_note VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at DATETIME NULL,
  KEY idx_user_id (user_id),
  KEY idx_status (status)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS game_categories (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(40) NOT NULL UNIQUE,
  name        VARCHAR(80) NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  is_active   TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS games (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id  INT UNSIGNED NOT NULL,
  category_id  INT UNSIGNED NOT NULL,
  code         VARCHAR(80) NOT NULL,                         -- provider's game id
  title        VARCHAR(120) NOT NULL,
  image_url    VARCHAR(255) NULL,
  launch_url   VARCHAR(500) NULL,
  status       ENUM('active','disabled','maintenance') NOT NULL DEFAULT 'active',
  is_popular   TINYINT(1) NOT NULL DEFAULT 0,
  sort_order   INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_game_provider_code (provider_id, code),
  KEY idx_games_cat (category_id, status, sort_order),
  CONSTRAINT fk_games_provider FOREIGN KEY (provider_id) REFERENCES game_providers(id),
  CONSTRAINT fk_games_category FOREIGN KEY (category_id) REFERENCES game_categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_sessions (
  id                   BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id              BIGINT UNSIGNED NOT NULL,
  game_id              INT UNSIGNED NOT NULL,
  provider_session_id  VARCHAR(120) NULL,
  token_hash           CHAR(64) NULL UNIQUE,                 -- launch token given to provider
  status               ENUM('active','ended','expired') NOT NULL DEFAULT 'active',
  ip_address           VARCHAR(45) NULL,
  started_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at             DATETIME NULL,
  KEY idx_gs_user (user_id, started_at),
  CONSTRAINT fk_gs_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_gs_game FOREIGN KEY (game_id) REFERENCES games(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS game_transactions (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  provider_id       INT UNSIGNED NOT NULL,
  provider_txn_id   VARCHAR(120) NOT NULL,
  user_id           BIGINT UNSIGNED NOT NULL,
  game_id           INT UNSIGNED NULL,
  session_id        BIGINT UNSIGNED NULL,
  round_id          VARCHAR(120) NULL,
  type              ENUM('bet','win','refund','rollback') NOT NULL,
  amount            DECIMAL(14,2) NOT NULL,
  status            ENUM('pending','settled','failed','reversed') NOT NULL DEFAULT 'pending',
  ledger_txn_id     CHAR(36) NULL,
  raw_payload       JSON NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gt_provider_txn (provider_id, provider_txn_id),   -- callback idempotency
  KEY idx_gt_user (user_id, created_at),
  KEY idx_gt_round (provider_id, round_id),
  CONSTRAINT chk_gt_amount CHECK (amount >= 0),
  CONSTRAINT fk_gt_provider FOREIGN KEY (provider_id) REFERENCES game_providers(id),
  CONSTRAINT fk_gt_user     FOREIGN KEY (user_id)     REFERENCES users(id),
  CONSTRAINT fk_gt_game     FOREIGN KEY (game_id)     REFERENCES games(id) ON DELETE SET NULL,
  CONSTRAINT fk_gt_session  FOREIGN KEY (session_id)  REFERENCES game_sessions(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- WINGO (sandbox/auditable: commit-reveal hashes) ----------
CREATE TABLE IF NOT EXISTS wingo_periods (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  period_id    VARCHAR(24) NOT NULL UNIQUE,                  -- common period ID, e.g. 20261203100010001
  game_type    ENUM('30s','1m','3m','5m') NOT NULL,
  starts_at    DATETIME NOT NULL,
  ends_at      DATETIME NOT NULL,
  status       ENUM('open','locked','settled','void') NOT NULL DEFAULT 'open',
  server_seed_hash CHAR(64) NOT NULL,                        -- published BEFORE bets open
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_wp_type_time (game_type, starts_at),
  KEY idx_wp_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wingo_results (
  id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  period_id    BIGINT UNSIGNED NOT NULL UNIQUE,
  number       TINYINT UNSIGNED NOT NULL,
  color        VARCHAR(20) NOT NULL,
  size         ENUM('big','small') NOT NULL,
  server_seed  CHAR(64) NOT NULL,                            -- revealed after settle; sha256(seed)=server_seed_hash
  result_hash  CHAR(64) NOT NULL,
  settled_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_wr_number CHECK (number BETWEEN 0 AND 9),
  CONSTRAINT fk_wr_period FOREIGN KEY (period_id) REFERENCES wingo_periods(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wingo_bets (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id         BIGINT UNSIGNED NOT NULL,
  period_id       BIGINT UNSIGNED NOT NULL,
  selection_type  ENUM('color','number','size') NOT NULL,
  selection       VARCHAR(10) NOT NULL,
  amount          DECIMAL(14,2) NOT NULL,
  multiplier      DECIMAL(6,2) NULL,
  status          ENUM('pending','won','lost','refunded') NOT NULL DEFAULT 'pending',
  payout          DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  bet_ledger_txn_id    CHAR(36) NULL,
  payout_ledger_txn_id CHAR(36) NULL,
  idempotency_key VARCHAR(120) NULL UNIQUE,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_wb_user (user_id, created_at),
  KEY idx_wb_period (period_id, status),
  CONSTRAINT chk_wb_amount CHECK (amount > 0),
  CONSTRAINT fk_wb_user   FOREIGN KEY (user_id)   REFERENCES users(id),
  CONSTRAINT fk_wb_period FOREIGN KEY (period_id) REFERENCES wingo_periods(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- REFERRALS & BONUSES ----------
CREATE TABLE IF NOT EXISTS referrals (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  referrer_id   BIGINT UNSIGNED NOT NULL,
  referred_id   BIGINT UNSIGNED NOT NULL UNIQUE,             -- a user can be referred once
  status        ENUM('pending','qualified','rewarded','rejected') NOT NULL DEFAULT 'pending',
  reward_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  rewarded_at   DATETIME NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ref_referrer (referrer_id, status),
  CONSTRAINT chk_ref_self CHECK (referrer_id <> referred_id),
  CONSTRAINT fk_ref_referrer FOREIGN KEY (referrer_id) REFERENCES users(id),
  CONSTRAINT fk_ref_referred FOREIGN KEY (referred_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bonuses (
  id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code                VARCHAR(40) NOT NULL UNIQUE,
  name                VARCHAR(120) NOT NULL,
  type                ENUM('welcome','daily','weekly','referral','promo') NOT NULL,
  amount              DECIMAL(14,2) NULL,
  percent             DECIMAL(5,2) NULL,
  max_amount          DECIMAL(14,2) NULL,
  min_deposit         DECIMAL(14,2) NULL,
  wagering_multiplier DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  eligibility         JSON NULL,                             -- configurable rules
  expiry_days         INT UNSIGNED NULL,
  valid_from          DATETIME NULL,
  valid_to            DATETIME NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_bonuses (
  id                BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id           BIGINT UNSIGNED NOT NULL,
  bonus_id          INT UNSIGNED NOT NULL,
  claim_key         VARCHAR(60) NOT NULL,                    -- e.g. 'welcome', 'daily:2026-12-03'
  amount            DECIMAL(14,2) NOT NULL,
  status            ENUM('active','completed','expired','cancelled') NOT NULL DEFAULT 'active',
  wagering_required DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  wagering_done     DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  ledger_txn_id     CHAR(36) NULL,
  expires_at        DATETIME NULL,
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ub_claim (user_id, claim_key),               -- no double-claim
  KEY idx_ub_status (status, expires_at),
  CONSTRAINT fk_ub_user  FOREIGN KEY (user_id)  REFERENCES users(id),
  CONSTRAINT fk_ub_bonus FOREIGN KEY (bonus_id) REFERENCES bonuses(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- CONTENT / SYSTEM ----------
CREATE TABLE IF NOT EXISTS notifications (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NULL,                          -- NULL = broadcast
  type        VARCHAR(40) NOT NULL DEFAULT 'info',
  title       VARCHAR(150) NOT NULL,
  body        TEXT NULL,
  read_at     DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_notif_user (user_id, read_at, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS announcements (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(150) NOT NULL,
  body        TEXT NOT NULL,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  starts_at   DATETIME NULL,
  ends_at     DATETIME NULL,
  created_by  INT UNSIGNED NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ann_admin FOREIGN KEY (created_by) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key   VARCHAR(80) PRIMARY KEY,
  setting_value TEXT NULL,
  is_sensitive  TINYINT(1) NOT NULL DEFAULT 0,
  updated_by    INT UNSIGNED NULL,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_set_admin FOREIGN KEY (updated_by) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  actor_type  ENUM('user','admin','system') NOT NULL,
  actor_id    BIGINT UNSIGNED NULL,
  action      VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NULL,
  entity_id   VARCHAR(64) NULL,
  old_value   JSON NULL,
  new_value   JSON NULL,
  ip_address  VARCHAR(45) NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_audit_actor (actor_type, actor_id, created_at),
  KEY idx_audit_entity (entity_type, entity_id),
  KEY idx_audit_action (action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- =====================================================================
-- SEED DATA (idempotent)
-- =====================================================================
INSERT IGNORE INTO admin_roles (name, label) VALUES
  ('super_admin','Super Admin'),
  ('admin','Admin'),
  ('finance_manager','Finance Manager'),
  ('support_manager','Support Manager'),
  ('game_manager','Game Manager');

INSERT IGNORE INTO admin_permissions (role_id, permission)
SELECT r.id, p.perm FROM admin_roles r
JOIN (
  SELECT 'super_admin' role, '*' perm
  UNION ALL SELECT 'admin','users.view' UNION ALL SELECT 'admin','users.manage'
  UNION ALL SELECT 'admin','kyc.review' UNION ALL SELECT 'admin','deposits.view'
  UNION ALL SELECT 'admin','withdrawals.view' UNION ALL SELECT 'admin','games.view'
  UNION ALL SELECT 'admin','games.manage' UNION ALL SELECT 'admin','bonuses.manage'
  UNION ALL SELECT 'admin','announcements.manage' UNION ALL SELECT 'admin','reports.view'
  UNION ALL SELECT 'admin','audit.view'
  UNION ALL SELECT 'finance_manager','users.view' UNION ALL SELECT 'finance_manager','deposits.view'
  UNION ALL SELECT 'finance_manager','deposits.manage' UNION ALL SELECT 'finance_manager','withdrawals.view'
  UNION ALL SELECT 'finance_manager','withdrawals.manage' UNION ALL SELECT 'finance_manager','reports.view'
  UNION ALL SELECT 'support_manager','users.view' UNION ALL SELECT 'support_manager','kyc.review'
  UNION ALL SELECT 'support_manager','announcements.manage'
  UNION ALL SELECT 'game_manager','games.view' UNION ALL SELECT 'game_manager','games.manage'
  UNION ALL SELECT 'game_manager','providers.manage'
) p ON p.role = r.name;

INSERT IGNORE INTO game_categories (code, name, sort_order) VALUES
  ('popular','Popular',1),('original','Original',2),('slots','Slots',3),
  ('lottery','Lottery',4),('sports','Sports',5),('mini','Mini Games',6),
  ('pvc','PVC',7),('fishing','Fishing',8);

INSERT IGNORE INTO game_providers (code, name, mode, status) VALUES
  ('internal','Khelv Club Originals','sandbox','active'),
  ('jili','JILI','sandbox','inactive'),
  ('spribe','Spribe','sandbox','inactive');

INSERT IGNORE INTO payment_providers (code, name, mode, status) VALUES
  ('sandbox','Sandbox Gateway','sandbox','active');

INSERT IGNORE INTO site_settings (setting_key, setting_value) VALUES
  ('site_name','Khelv Club'),
  ('maintenance_mode','false'),
  ('real_money_enabled','false'),
  ('min_age','18'),
  ('support_url',''),
  ('telegram_url','');

CREATE TABLE IF NOT EXISTS banners (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  image_url   VARCHAR(255) NOT NULL,
  starts_at   DATETIME NULL,
  ends_at     DATETIME NULL,
  link_url    VARCHAR(500) NULL,
  is_active   TINYINT(1) NOT NULL DEFAULT 1,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Demo coins ki request (asli payment se koi sambandh nahi)
CREATE TABLE IF NOT EXISTS coin_requests (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     BIGINT UNSIGNED NOT NULL,
  amount      DECIMAL(14,2) NOT NULL,
  status      ENUM('pending','processing','approved','rejected') NOT NULL DEFAULT 'pending',
  reviewed_by INT UNSIGNED NULL,
  reviewed_at DATETIME NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_coinreq_user (user_id, id),
  KEY idx_coinreq_status (status, id),
  CONSTRAINT fk_coinreq_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS trc20_receipts (
  request_id BIGINT UNSIGNED PRIMARY KEY,
  quantity DECIMAL(10,2) NOT NULL,
  address CHAR(34) NOT NULL,
  screenshot MEDIUMBLOB NOT NULL
) ENGINE=InnoDB;
