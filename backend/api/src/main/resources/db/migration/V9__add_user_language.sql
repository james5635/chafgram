-- FR-1.8: per-user UI language. Existing members keep English.
ALTER TABLE users ADD COLUMN language ENUM('en', 'ja') NOT NULL DEFAULT 'en';
