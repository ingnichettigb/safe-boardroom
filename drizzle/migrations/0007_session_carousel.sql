ALTER TABLE public.sessions
  ADD COLUMN carousel_seconds integer,
  ADD COLUMN carousel_order uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN carousel_seen uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN carousel_step integer NOT NULL DEFAULT 0,
  ADD COLUMN carousel_tick_at timestamptz,
  ADD COLUMN carousel_auto_read boolean NOT NULL DEFAULT false;

ALTER TABLE public.sessions
  ADD CONSTRAINT sessions_carousel_seconds_check CHECK (carousel_seconds IS NULL OR carousel_seconds IN (15, 20));

COMMENT ON COLUMN public.sessions.carousel_seconds IS 'Seconds between carousel steps on the projector; NULL = carousel blocked.';
COMMENT ON COLUMN public.sessions.carousel_order IS 'Carousel ring of approved post ids; the first one is the centre (B2).';
COMMENT ON COLUMN public.sessions.carousel_seen IS 'Post ids that already passed through the centre; new posts queue ahead of them.';
COMMENT ON COLUMN public.sessions.carousel_step IS 'Incremented on every carousel write; used as compare-and-set so only one screen advances.';