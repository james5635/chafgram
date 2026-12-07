-- A message can reference a story (reply/share into a DM); the story stays the source of truth.
ALTER TABLE messages
  MODIFY COLUMN type ENUM('text','image','video','file','system','post','story') NOT NULL DEFAULT 'text',
  ADD COLUMN story_id BIGINT NULL,
  ADD CONSTRAINT fk_messages_story FOREIGN KEY (story_id) REFERENCES stories (id) ON DELETE SET NULL;
