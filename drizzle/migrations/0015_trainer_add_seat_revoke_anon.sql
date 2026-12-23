REVOKE EXECUTE ON FUNCTION public.trainer_add_attendance_seat(uuid, text, text, text)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trainer_add_attendance_seat(uuid, text, text, text)
TO authenticated, service_role;