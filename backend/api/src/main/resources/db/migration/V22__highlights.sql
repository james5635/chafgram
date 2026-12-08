-- Story highlights: named, replayable collections on a profile.
CREATE TABLE highlights (
  id             BIGINT      NOT NULL AUTO_INCREMENT,
  owner_id       BIGINT      NOT NULL,
  title          VARCHAR(50) NOT NULL,
  cover_media_id BIGINT      NULL,
  cover_story_id BIGINT      NULL,
  created_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  CONSTRAINT fk_highlights_owner       FOREIGN KEY (owner_id)       REFERENCES users (id)        ON DELETE CASCADE,
  CONSTRAINT fk_highlights_cover       FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL,
  CONSTRAINT fk_highlights_cover_story FOREIGN KEY (cover_story_id) REFERENCES stories (id)      ON DELETE SET NULL,
  INDEX idx_highlights_owner (owner_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE highlight_stories (
  highlight_id BIGINT NOT NULL,
  story_id     BIGINT NOT NULL,
  position     INT    NOT NULL,
  added_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (highlight_id, story_id),
  CONSTRAINT fk_highlight_stories_highlight FOREIGN KEY (highlight_id) REFERENCES highlights (id) ON DELETE CASCADE,
  CONSTRAINT fk_highlight_stories_story     FOREIGN KEY (story_id)     REFERENCES stories (id)     ON DELETE CASCADE,
  UNIQUE KEY uk_highlight_position (highlight_id, position),
  INDEX idx_highlight_stories_story (story_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
