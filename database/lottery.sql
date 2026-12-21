CREATE TABLE IF NOT EXISTS demo_rounds (
 game VARCHAR(12) NOT NULL,
 seconds INT UNSIGNED NOT NULL,
 closes_at BIGINT UNSIGNED NOT NULL,
 result VARCHAR(64) NULL,
 preset_result VARCHAR(64) NULL,
 PRIMARY KEY(game,seconds,closes_at),
 KEY due(result,closes_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS demo_picks (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 user_id BIGINT UNSIGNED NOT NULL,
 game VARCHAR(12) NOT NULL,
 seconds INT UNSIGNED NOT NULL,
 closes_at BIGINT UNSIGNED NOT NULL,
 choice VARCHAR(64) NOT NULL,
 reward INT UNSIGNED NOT NULL,
 earned INT UNSIGNED NULL,
 correct TINYINT(4) NULL,
 submitted_at DATETIME(3) NULL,
 UNIQUE KEY unique_choice(user_id,game,seconds,closes_at,choice),
 KEY round_entries(game,seconds,closes_at,id),
 KEY pending(earned,closes_at),
 KEY recent(game,id)
) ENGINE=InnoDB;

