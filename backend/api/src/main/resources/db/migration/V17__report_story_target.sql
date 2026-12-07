-- Reports can target a story.
ALTER TABLE reports
  MODIFY COLUMN target_type ENUM('post','comment','message','user','story') NOT NULL;
