-- Run this in your MySQL database (e.g. smartfarm) before using user messages API.
-- Table: message_id, name, user_email, subject, message, created_at.

CREATE TABLE IF NOT EXISTS user_messages (
  message_id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(255) NULL,
  user_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
