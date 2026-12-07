-- One persistent Close Friends list per member.
CREATE TABLE close_friends (
  owner_id   BIGINT NOT NULL,
  member_id  BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (owner_id, member_id),
  CONSTRAINT fk_close_friends_owner  FOREIGN KEY (owner_id)  REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_close_friends_member FOREIGN KEY (member_id) REFERENCES users (id) ON DELETE CASCADE,
  INDEX idx_close_friends_member (member_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
