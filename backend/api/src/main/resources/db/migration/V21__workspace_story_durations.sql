-- Workspace-wide story lifetime and viewer pace.
ALTER TABLE workspace_settings
  ADD COLUMN story_ttl_hours INT NOT NULL DEFAULT 24,
  ADD COLUMN story_auto_advance_seconds INT NOT NULL DEFAULT 5;
