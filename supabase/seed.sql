-- Clean Seed Data for Supabase Digital SAT Schema
WITH inserted_exam AS (
  INSERT INTO public.mock_exams (title, description, rw_duration_seconds, math_duration_seconds, is_published)
  VALUES (
    'SwitchPrep Official-Style Practice Test 1',
    'Full-length Digital SAT simulation covering Reading & Writing and Math Modules 1 and 2.',
    3840,
    4200,
    TRUE
  )
  RETURNING id
),
q1 AS (
  INSERT INTO public.questions (section, domain, module_number, difficulty, question_type, passage, prompt, options, correct_answer, explanation, is_published)
  VALUES (
    'reading_writing',
    'Craft and Structure',
    1,
    'easy',
    'mcq',
    'Because an archival fire destroyed almost all of architect Miriam Hale''s blueprints in 1948, historians must piece together her process from scattered permits, leaving any biography inevitably ______.',
    'Which choice completes the text with the most logical and precise word?',
    '[{"label":"A","text":"exhaustive"},{"label":"B","text":"speculative"},{"label":"C","text":"redundant"},{"label":"D","text":"lucrative"}]'::jsonb,
    'B',
    'With primary records destroyed, historians must rely on conjecture, making the biography speculative.',
    TRUE
  )
  RETURNING id
),
q2 AS (
  INSERT INTO public.questions (section, domain, module_number, difficulty, question_type, passage, prompt, options, correct_answer, explanation, is_published)
  VALUES (
    'math',
    'Algebra',
    1,
    'medium',
    'spr',
    NULL,
    'In the system of equations $3x + 2y = 19$ and $x - y = 3$, what is the value of $x$?',
    NULL,
    '5',
    'Multiply the second equation by 2 and add to the first: $5x = 25$, so $x = 5$.',
    TRUE
  )
  RETURNING id
)
INSERT INTO public.mock_exam_questions (exam_id, question_id, section, module_number, position)
SELECT inserted_exam.id, q1.id, 'reading_writing', 1, 1 FROM inserted_exam, q1
UNION ALL
SELECT inserted_exam.id, q2.id, 'math', 1, 1 FROM inserted_exam, q2;
