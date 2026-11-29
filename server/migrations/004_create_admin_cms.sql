CREATE TABLE IF NOT EXISTS admin_users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  last_login_at DATETIME NULL
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  admin_user_id CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  INDEX admin_sessions_expiry (expires_at),
  CONSTRAINT admin_sessions_user_fk
    FOREIGN KEY (admin_user_id) REFERENCES admin_users (id) ON DELETE CASCADE
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

ALTER TABLE registration_drafts
  ADD COLUMN registration_code VARCHAR(40) NULL,
  ADD COLUMN payment_status VARCHAR(24) NOT NULL DEFAULT 'unpaid',
  ADD COLUMN proof_drive_url VARCHAR(2048) NULL,
  ADD COLUMN paid_at DATETIME NULL,
  ADD COLUMN updated_by_admin_id CHAR(36) NULL,
  ADD UNIQUE KEY registration_drafts_code_unique (registration_code),
  ADD INDEX registration_drafts_payment_status (status, payment_status, updated_at);

UPDATE registration_drafts
  SET registration_code = invoice_number
  WHERE registration_code IS NULL AND invoice_number IS NOT NULL;

CREATE TABLE IF NOT EXISTS registration_status_history (
  id CHAR(36) NOT NULL PRIMARY KEY,
  registration_id CHAR(36) NOT NULL,
  admin_user_id CHAR(36) NOT NULL,
  previous_status VARCHAR(24) NOT NULL,
  new_status VARCHAR(24) NOT NULL,
  proof_drive_url VARCHAR(2048) NULL,
  created_at DATETIME NOT NULL,
  INDEX registration_status_history_registration (registration_id, created_at),
  CONSTRAINT registration_status_history_registration_fk
    FOREIGN KEY (registration_id) REFERENCES registration_drafts (id) ON DELETE CASCADE,
  CONSTRAINT registration_status_history_admin_fk
    FOREIGN KEY (admin_user_id) REFERENCES admin_users (id)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_packages (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  package_key VARCHAR(100) NOT NULL UNIQUE,
  content_json JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_content (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  content_json JSON NOT NULL,
  updated_by_admin_id CHAR(36) NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT site_content_admin_fk
    FOREIGN KEY (updated_by_admin_id) REFERENCES admin_users (id)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS site_media (
  id CHAR(36) NOT NULL PRIMARY KEY,
  stored_name VARCHAR(255) NOT NULL UNIQUE,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size BIGINT UNSIGNED NOT NULL,
  public_url VARCHAR(512) NOT NULL,
  uploaded_by_admin_id CHAR(36) NOT NULL,
  created_at DATETIME NOT NULL,
  INDEX site_media_created (created_at),
  CONSTRAINT site_media_admin_fk
    FOREIGN KEY (uploaded_by_admin_id) REFERENCES admin_users (id)
) ENGINE=InnoDB
  DEFAULT CHARACTER SET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;
