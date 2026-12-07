-- One reaction per viewer per story; notifications can reference a story.
CREATE TABLE story_reactions (
  story_id   BIGINT      NOT NULL,
  user_id    BIGINT      NOT NULL,
  type       ENUM('like','love','haha','wow','sad','angry') NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (story_id, user_id),
  CONSTRAINT fk_story_reactions_story FOREIGN KEY (story_id) REFERENCES stories (id) ON DELETE CASCADE,
  CONSTRAINT fk_story_reactions_user  FOREIGN KEY (user_id)  REFERENCES users (id)   ON DELETE CASCADE,
  INDEX idx_story_reactions_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

ALTER TABLE notifications
  MODIFY COLUMN entity_type ENUM('post','comment','message','user','story') NULL;
