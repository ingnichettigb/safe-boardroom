-- Solo se test.sql era GIA' stato eseguito: aggiorna la chiave del corso Base.
UPDATE public.course_test_keys SET correct = ARRAY[1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,1,2,3,2,1,3,2,1,3,2,1,3] WHERE kind = 'base';
