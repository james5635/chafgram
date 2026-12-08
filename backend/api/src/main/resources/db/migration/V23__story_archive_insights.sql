-- Archive insights: early exits, and explicit reply/share context for story DMs.
CREATE TABLE story_exits (
  id         BIGINT      NOT NULL AUTO_INCREMENT,
  story_id   BIGINT      NOT NULL,
  viewer_id  BIGINT      NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  CONSTRAINT fk_story_exits_story  FOREIGN KEY (story_id)  REFERENCES stories (id) ON DELETE CASCADE,
  CONSTRAINT fk_story_exits_viewer FOREIGN KEY (viewer_id) REFERENCES users (id)   ON DELETE CASCADE,
  INDEX idx_story_exits_story (story_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE messages
  ADD COLUMN story_context ENUM('reply','share') NULL;

UPDATE messages SET story_context = 'share' WHERE story_id IS NOT NULL;
