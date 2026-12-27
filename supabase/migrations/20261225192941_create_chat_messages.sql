/*
# Create chat_messages table for Sahayak AI chat persistence

1. New Tables
- `chat_messages`
  - `id` (uuid, primary key, defaults to random uuid)
  - `role` (text, not null) — either 'user' or 'assistant'
  - `text` (text, not null) — message body
  - `source` (text, nullable) — 'company' | 'ai' | 'escalation' (assistant messages only)
  - `created_at` (timestamptz, defaults to now)

2. Security
- Enable RLS on `chat_messages`.
- This is a single-tenant demo app with no sign-in screen, so policies target
  `anon, authenticated` and allow shared CRUD (data is intentionally public).
- Grant SELECT and INSERT to `anon` + `authenticated` (only operations the app uses).
*/

CREATE TABLE IF NOT EXISTS chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  text text NOT NULL,
  source text CHECK (source IN ('company', 'ai', 'escalation')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT ON chat_messages TO anon, authenticated;

DROP POLICY IF EXISTS "anon_select_chat_messages" ON chat_messages;
CREATE POLICY "anon_select_chat_messages" ON chat_messages FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_insert_chat_messages" ON chat_messages;
CREATE POLICY "anon_insert_chat_messages" ON chat_messages FOR INSERT
TO anon, authenticated WITH CHECK (true);
