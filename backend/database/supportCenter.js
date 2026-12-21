
module.exports = async function supportCenter(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS support_settings (
      setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
      setting_value TEXT NULL,
      updated_by BIGINT NULL,
      updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS support_chats (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      user_id BIGINT NOT NULL,
      status ENUM('open', 'closed') NOT NULL DEFAULT 'open',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_support_chat_user (user_id),
      INDEX idx_support_chat_status (status),
      INDEX idx_support_chat_updated (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS support_chat_messages (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      chat_id BIGINT UNSIGNED NOT NULL,
      sender_type ENUM('user', 'admin') NOT NULL,
      sender_id BIGINT NOT NULL,
      message TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_support_message_chat (chat_id, id),
      CONSTRAINT fk_support_chat_messages_chat
        FOREIGN KEY (chat_id)
        REFERENCES support_chats(id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await conn.query(`
    INSERT IGNORE INTO support_settings
      (setting_key, setting_value)
    VALUES
      ('telegram_url', ''),
      ('website_url', '')
  `);

  console.log('Support Center migration completed.');
};
