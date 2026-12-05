-- Signup is always open now; the workspace no longer has a signup policy.
ALTER TABLE workspace_settings DROP COLUMN signup_mode;
