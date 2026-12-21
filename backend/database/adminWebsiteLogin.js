
module.exports = async function adminWebsiteLogin(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS admin_website_links (
      admin_id INT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,

      created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

      updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

      PRIMARY KEY (admin_id),

      UNIQUE KEY uq_admin_website_user (user_id),

      CONSTRAINT fk_admin_website_link_admin
        FOREIGN KEY (admin_id)
        REFERENCES admins(id)
        ON DELETE CASCADE,

      CONSTRAINT fk_admin_website_link_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
      DEFAULT CHARSET=utf8mb4
      COLLATE=utf8mb4_unicode_ci
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS admin_website_login_codes (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,

      code_hash CHAR(64) NOT NULL,

      admin_id INT UNSIGNED NOT NULL,
      user_id BIGINT UNSIGNED NOT NULL,

      expires_at DATETIME NOT NULL,
      used_at DATETIME NULL,

      created_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

      PRIMARY KEY (id),

      UNIQUE KEY uq_admin_website_code (code_hash),

      KEY idx_admin_website_expiry (expires_at),

      CONSTRAINT fk_admin_website_code_admin
        FOREIGN KEY (admin_id)
        REFERENCES admins(id)
        ON DELETE CASCADE,

      CONSTRAINT fk_admin_website_code_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB
      DEFAULT CHARSET=utf8mb4
      COLLATE=utf8mb4_unicode_ci
  `);

  console.log("Admin Website Auto Login tables ready.");
};
