-- File: docs/sql/archivio.sql | Progetto: SafeBoard | 30/12/2026
-- Scopo: data di archiviazione dei corsi (vuota = corso attivo). Da eseguire una volta.
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS archived_at timestamptz;
NOTIFY pgrst, 'reload schema';
