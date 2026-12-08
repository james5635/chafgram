-- Optional profile cover (banner) image, authorized like an avatar.
ALTER TABLE users
  ADD COLUMN cover_media_id BIGINT NULL,
  ADD CONSTRAINT fk_users_cover FOREIGN KEY (cover_media_id) REFERENCES media_assets (id) ON DELETE SET NULL;
