-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Function to automatically update `updated_at` timestamps
CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    full_name TEXT NOT NULL,
    phone_number TEXT UNIQUE NULL,
    google_id TEXT UNIQUE NULL,
    password_hash TEXT NULL,
    interface_lang VARCHAR(8) NULL,
    learn_lang VARCHAR(8) NULL,
    dark_mode BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for users table
CREATE UNIQUE INDEX idx_users_phone ON users(phone_number);
CREATE UNIQUE INDEX idx_users_google ON users(google_id);

-- Trigger to auto-update `updated_at` on users table
CREATE TRIGGER set_users_timestamp
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

-- Folders Table
CREATE TABLE folders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    words_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for folders table
CREATE INDEX idx_folders_user ON folders(user_id);
CREATE INDEX idx_folders_user_updated ON folders(user_id, updated_at DESC);

-- Trigger to auto-update `updated_at` on folders table
CREATE TRIGGER set_folders_timestamp
BEFORE UPDATE ON folders
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

-- Words Table
CREATE TABLE words (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    folder_id UUID NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
    foreign_word TEXT NOT NULL,
    translation TEXT NOT NULL,
    phonetic TEXT NULL,
    image_note TEXT NULL,
    review_count INT NOT NULL DEFAULT 0,
    correct_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for words table
CREATE INDEX idx_words_user_folder ON words(user_id, folder_id);
CREATE INDEX idx_words_folder_created ON words(folder_id, created_at);
CREATE INDEX idx_words_search ON words USING GIN (to_tsvector('simple', foreign_word || ' ' || translation));

-- Trigger to auto-update `updated_at` on words table
CREATE TRIGGER set_words_timestamp
BEFORE UPDATE ON words
FOR EACH ROW
EXECUTE PROCEDURE trigger_set_timestamp();

-- Quiz Sessions Table
CREATE TABLE quiz_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    folder_id UUID NULL REFERENCES folders(id) ON DELETE SET NULL,
    mode VARCHAR(8) NOT NULL, -- 'w2t' | 't2w'
    total INT NOT NULL,
    correct INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for quiz_sessions table
CREATE INDEX idx_quiz_user_folder ON quiz_sessions(user_id, folder_id);
CREATE INDEX idx_quiz_user_created ON quiz_sessions(user_id, created_at DESC);
