-- Phase 2: Row-Level Security (RLS), Anti-Cheat View & Server-Side Grading RPC

-- Admin helper function
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Enable RLS on all tables (default-deny)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mock_exam_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempt_answers ENABLE ROW LEVEL SECURITY;

-- PROFILES policies
CREATE POLICY "Users read own profile or admin reads all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own display_name only"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- QUESTIONS policies (strictly admin-only for direct table reads to prevent answer leaks)
CREATE POLICY "Only admins can read raw questions with answers"
  ON public.questions FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Only admins can insert questions"
  ON public.questions FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins can update questions"
  ON public.questions FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Only admins can delete questions"
  ON public.questions FOR DELETE
  USING (public.is_admin());

-- Secure student/public view omitting correct_answer and explanation
CREATE OR REPLACE VIEW public.public_exam_questions
WITH (security_invoker = false)
AS
SELECT
  q.id,
  q.section,
  q.domain,
  q.module_number,
  q.difficulty,
  q.question_type,
  q.passage,
  q.prompt,
  q.options,
  q.created_at
FROM public.questions q
WHERE q.is_published = TRUE;

GRANT SELECT ON public.public_exam_questions TO anon, authenticated;

-- MOCK EXAMS policies
CREATE POLICY "Anyone can read published mock exams or admin reads all"
  ON public.mock_exams FOR SELECT
  USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Only admins manage mock exams"
  ON public.mock_exams FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- MOCK EXAM QUESTIONS policies
CREATE POLICY "Read mappings for published exams or admin"
  ON public.mock_exam_questions FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mock_exams e
      WHERE e.id = mock_exam_questions.exam_id
        AND e.is_published = TRUE
    )
  );

CREATE POLICY "Only admins manage mock exam questions"
  ON public.mock_exam_questions FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- EXAM ATTEMPTS policies
CREATE POLICY "Users read own attempts or admin reads all"
  ON public.exam_attempts FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Authenticated users create own attempts"
  ON public.exam_attempts FOR INSERT
  WITH CHECK (user_id = auth.uid() AND status = 'in_progress');

CREATE POLICY "Only admins update attempts directly"
  ON public.exam_attempts FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ATTEMPT ANSWERS policies
CREATE POLICY "Users read own answers or admin reads all"
  ON public.attempt_answers FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.exam_attempts a
      WHERE a.id = attempt_answers.attempt_id
        AND a.user_id = auth.uid()
    )
  );

CREATE POLICY "Users upsert own answers only while attempt is in_progress"
  ON public.attempt_answers FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.exam_attempts a
      WHERE a.id = attempt_answers.attempt_id
        AND a.user_id = auth.uid()
        AND a.status = 'in_progress'
    )
  );

CREATE POLICY "Users update own answers only while attempt is in_progress"
  ON public.attempt_answers FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.exam_attempts a
      WHERE a.id = attempt_answers.attempt_id
        AND a.user_id = auth.uid()
        AND a.status = 'in_progress'
    )
  )
  WITH CHECK (
    is_correct IS NULL
  );

-- Server-side grading RPC (SECURITY DEFINER): grades answers, computes 200-800 scaled scores,
-- marks attempt 'completed', and unlocks review only after completion.
CREATE OR REPLACE FUNCTION public.submit_and_grade_exam(p_attempt_id UUID)
RETURNS TABLE (
  attempt_id UUID,
  rw_scaled_score INTEGER,
  math_scaled_score INTEGER,
  total_score INTEGER,
  completed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.exam_attempts%ROWTYPE;
  v_rw_total INTEGER := 0;
  v_rw_correct INTEGER := 0;
  v_math_total INTEGER := 0;
  v_math_correct INTEGER := 0;
  v_rw_scaled INTEGER;
  v_math_scaled INTEGER;
  v_total INTEGER;
  v_completed_at TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_attempt
  FROM public.exam_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Exam attempt not found';
  END IF;

  IF v_attempt.user_id IS NOT NULL AND v_attempt.user_id <> auth.uid() AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: cannot submit another user''s exam attempt';
  END IF;

  IF v_attempt.status = 'completed' THEN
    RETURN QUERY SELECT
      v_attempt.id,
      v_attempt.rw_scaled_score,
      v_attempt.math_scaled_score,
      v_attempt.total_score,
      v_attempt.completed_at;
    RETURN;
  END IF;

  -- Grade each submitted answer against public.questions.correct_answer
  UPDATE public.attempt_answers aa
  SET is_correct = (
    CASE
      WHEN q.question_type = 'mcq' THEN
        UPPER(TRIM(COALESCE(aa.selected_answer, ''))) = UPPER(TRIM(q.correct_answer))
      ELSE
        TRIM(COALESCE(aa.selected_answer, '')) = ANY (string_to_array(q.correct_answer, '|'))
    END
  )
  FROM public.questions q
  WHERE aa.attempt_id = p_attempt_id
    AND aa.question_id = q.id;

  SELECT
    COUNT(*) FILTER (WHERE meq.section = 'reading_writing'),
    COUNT(*) FILTER (WHERE meq.section = 'reading_writing' AND aa.is_correct = TRUE),
    COUNT(*) FILTER (WHERE meq.section = 'math'),
    COUNT(*) FILTER (WHERE meq.section = 'math' AND aa.is_correct = TRUE)
  INTO v_rw_total, v_rw_correct, v_math_total, v_math_correct
  FROM public.mock_exam_questions meq
  LEFT JOIN public.attempt_answers aa
    ON aa.attempt_id = p_attempt_id AND aa.question_id = meq.question_id
  WHERE meq.exam_id = v_attempt.exam_id;

  v_rw_scaled := LEAST(800, GREATEST(200,
    200 + ROUND((COALESCE(v_rw_correct::NUMERIC / NULLIF(v_rw_total, 0), 0) * 600) / 10.0) * 10
  ))::INTEGER;

  v_math_scaled := LEAST(800, GREATEST(200,
    200 + ROUND((COALESCE(v_math_correct::NUMERIC / NULLIF(v_math_total, 0), 0) * 600) / 10.0) * 10
  ))::INTEGER;

  v_total := v_rw_scaled + v_math_scaled;

  UPDATE public.exam_attempts
  SET
    status = 'completed',
    completed_at = v_completed_at,
    rw_scaled_score = v_rw_scaled,
    math_scaled_score = v_math_scaled,
    total_score = v_total
  WHERE id = p_attempt_id;

  RETURN QUERY SELECT p_attempt_id, v_rw_scaled, v_math_scaled, v_total, v_completed_at;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_and_grade_exam(UUID) TO authenticated;
