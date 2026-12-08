-- Admin-managed artwork shown on the public login screen.
CREATE TABLE login_images (
  id         BIGINT      NOT NULL AUTO_INCREMENT,
  media_id   BIGINT      NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (id),
  CONSTRAINT fk_login_images_media FOREIGN KEY (media_id) REFERENCES media_assets (id) ON DELETE CASCADE,
  UNIQUE KEY uk_login_images_media (media_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
