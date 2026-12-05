-- A message can reference a post (share into a DM); the post stays the source of truth.
ALTER TABLE messages
  MODIFY COLUMN type ENUM('text','image','video','file','system','post') NOT NULL DEFAULT 'text',
  ADD COLUMN post_id BIGINT NULL,
  ADD CONSTRAINT fk_messages_post FOREIGN KEY (post_id) REFERENCES posts (id) ON DELETE SET NULL;
