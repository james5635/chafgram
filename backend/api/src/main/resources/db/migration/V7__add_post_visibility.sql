-- FR-3.x: posts are public to the workspace or private to their author (BR-3.7).
-- Existing rows stay public, preserving the behavior before visibility existed.
ALTER TABLE posts
    ADD COLUMN visibility ENUM('public', 'private') NOT NULL DEFAULT 'public';

CREATE INDEX idx_posts_visibility_type_id ON posts (visibility, type, id);
