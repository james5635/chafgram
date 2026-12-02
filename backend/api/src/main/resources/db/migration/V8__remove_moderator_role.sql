-- BR-1.2 / product decision: only member and admin roles remain.
-- Demote first so no row holds a value outside the narrowed enum.
UPDATE users SET role = 'member' WHERE role = 'moderator';
UPDATE invites SET role = 'member' WHERE role = 'moderator';

ALTER TABLE users MODIFY COLUMN role ENUM('member', 'admin') NOT NULL DEFAULT 'member';
ALTER TABLE invites MODIFY COLUMN role ENUM('member', 'admin') NOT NULL DEFAULT 'member';
