-- Edit Profile: free-text location, optional profile link, and a normalized
-- skills table (FR-2.1). Existing members get NULL location/link and no skills.
ALTER TABLE users
  ADD COLUMN location VARCHAR(100) NULL,
  ADD COLUMN link VARCHAR(2048) NULL;

CREATE TABLE user_skills (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  position INT NOT NULL,
  skill VARCHAR(30) NOT NULL,
  UNIQUE KEY uniq_user_skills_user_skill (user_id, skill),
  KEY idx_user_skills_user_pos (user_id, position),
  CONSTRAINT fk_user_skills_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
