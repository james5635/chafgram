-- The one login image the admin chose; null keeps the default background.
ALTER TABLE workspace_settings
  ADD COLUMN login_image_id BIGINT NULL,
  ADD CONSTRAINT fk_workspace_login_image FOREIGN KEY (login_image_id) REFERENCES login_images (id) ON DELETE SET NULL;
