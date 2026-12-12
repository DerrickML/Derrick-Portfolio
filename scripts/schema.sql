CREATE TABLE IF NOT EXISTS portfolio_sections (
    section VARCHAR(32) PRIMARY KEY,
    payload JSON NOT NULL,
    version CHAR(36) NOT NULL,
    saved_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS portfolio_revisions (
    sequence_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id CHAR(36) NOT NULL UNIQUE,
    section VARCHAR(32) NOT NULL,
    reason VARCHAR(120) NOT NULL,
    created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    payload JSON NOT NULL,
    INDEX section_sequence (section, sequence_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS portfolio_activity (
    sequence_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id CHAR(36) NOT NULL UNIQUE,
    recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    action VARCHAR(150) NOT NULL,
    detail VARCHAR(512) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS portfolio_sessions (
    sid VARBINARY(128) PRIMARY KEY,
    expires BIGINT NOT NULL,
    payload JSON NOT NULL,
    INDEX expires_at (expires)
) ENGINE=InnoDB;
