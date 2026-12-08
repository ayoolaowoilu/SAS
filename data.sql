-- Select the sas_attendance database before running this script.
-- In TiDB Cloud SQL Editor, create the database separately if it does not exist.

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(200) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_auth_sessions_expiry (expires_at),
  CONSTRAINT fk_auth_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS class_sessions (
  id CHAR(36) NOT NULL PRIMARY KEY,
  lecturer_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  course_code VARCHAR(40) NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_class_sessions_lecturer (lecturer_id, created_at),
  CONSTRAINT fk_class_sessions_lecturer FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_sheets (
  id CHAR(36) NOT NULL PRIMARY KEY,
  class_session_id CHAR(36) NOT NULL,
  title VARCHAR(160) NOT NULL,
  code CHAR(6) NOT NULL UNIQUE,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  radius_m SMALLINT UNSIGNED NULL,
  check_in_methods JSON NULL,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  status ENUM('active', 'closed') NOT NULL DEFAULT 'active',
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  custom_fields JSON NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_attendance_class (class_session_id, created_at),
  INDEX idx_attendance_window (status, ends_at),
  CONSTRAINT fk_attendance_class FOREIGN KEY (class_session_id) REFERENCES class_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS attendance_records (
  id CHAR(36) NOT NULL PRIMARY KEY,
  sheet_id CHAR(36) NOT NULL,
  attendee_name VARCHAR(120) NULL,
  attendee_email VARCHAR(254) NULL,
  device_token_hash CHAR(64) NULL,
  checked_in_at DATETIME(3) NOT NULL,
  distance_m SMALLINT UNSIGNED NULL,
  check_in_method VARCHAR(16) NOT NULL DEFAULT 'GPS',
  ip_area VARCHAR(200) NULL,
  custom_answers JSON NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_attendee_per_sheet (sheet_id, attendee_email),
  UNIQUE KEY uq_attendee_device_per_sheet (sheet_id, device_token_hash),
  INDEX idx_attendance_records_sheet_time (sheet_id, checked_in_at),
  CONSTRAINT fk_attendance_records_sheet FOREIGN KEY (sheet_id) REFERENCES attendance_sheets(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Existing databases need the migration documented in README.md.
ALTER TABLE attendance_records MODIFY COLUMN distance_m SMALLINT UNSIGNED NULL;
ALTER TABLE attendance_sheets MODIFY COLUMN latitude DECIMAL(10, 7) NULL;
ALTER TABLE attendance_sheets MODIFY COLUMN longitude DECIMAL(10, 7) NULL;
ALTER TABLE attendance_sheets MODIFY COLUMN radius_m SMALLINT UNSIGNED NULL;
