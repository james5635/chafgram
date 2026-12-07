-- Ephemeral stories: 24h expiry by timestamp, audience, and per-viewer views.
CREATE TABLE stories (
  id         BIGINT      NOT NULL AUTO_INCREMENT,
  author_id  BIGINT      NOT NULL,
  media_id   BIGINT      NOT NULL,
  caption    VARCHAR(220) NULL,
  audience   ENUM('followers','only_me') NOT NULL DEFAULT 'followers',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  expires_at DATETIME(6) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_stories_author FOREIGN KEY (author_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_stories_media  FOREIGN KEY (media_id)  REFERENCES media_assets (id) ON DELETE CASCADE,
  INDEX idx_stories_author_created (author_id, created_at),
  INDEX idx_stories_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE story_views (
  id        BIGINT      NOT NULL AUTO_INCREMENT,
  story_id  BIGINT      NOT NULL,
  viewer_id BIGINT      NOT NULL,
  viewed_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  CONSTRAINT uk_story_views_story_viewer UNIQUE (story_id, viewer_id),
  CONSTRAINT fk_story_views_story  FOREIGN KEY (story_id)  REFERENCES stories (id) ON DELETE CASCADE,
  CONSTRAINT fk_story_views_viewer FOREIGN KEY (viewer_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
