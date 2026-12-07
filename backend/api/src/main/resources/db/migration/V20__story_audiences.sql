-- Story audience grows Close Friends and a per-story custom list.
-- Append only: MySQL stores ENUM values by index, so reordering would
-- silently rewrite existing 'only_me' rows.
ALTER TABLE stories
  MODIFY COLUMN audience ENUM('followers','only_me','close_friends','custom') NOT NULL DEFAULT 'followers';

CREATE TABLE story_audience_members (
  story_id BIGINT NOT NULL,
  user_id  BIGINT NOT NULL,
  PRIMARY KEY (story_id, user_id),
  CONSTRAINT fk_story_audience_story FOREIGN KEY (story_id) REFERENCES stories (id) ON DELETE CASCADE,
  CONSTRAINT fk_story_audience_user  FOREIGN KEY (user_id)  REFERENCES users (id)   ON DELETE CASCADE,
  INDEX idx_story_audience_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
