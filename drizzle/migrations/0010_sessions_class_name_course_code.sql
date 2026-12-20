ALTER TABLE public.sessions
  ADD COLUMN class_name text,
  ADD COLUMN course_code text,
  ADD CONSTRAINT sessions_class_name_max_length
    CHECK (char_length(class_name) <= 30),
  ADD CONSTRAINT sessions_course_code_max_length
    CHECK (char_length(course_code) <= 40);
