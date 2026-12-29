-- No row means no consent. Revocation takes effect for the next dataset request.
CREATE TABLE public.training_consent (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.training_consent ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.training_consent TO authenticated;
CREATE POLICY "Manage own training consent" ON public.training_consent
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.admin_dataset() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.has_role(auth.uid(), 'admin') IS NOT TRUE THEN RAISE EXCEPTION 'Forbidden'; END IF;
  RETURN jsonb_build_object(
    'chats', (SELECT coalesce(jsonb_agg(jsonb_build_object('context', c.context, 'messages', c.messages)
      ORDER BY c.created_at, c.id), '[]')
      FROM public.chat_interactions c JOIN public.training_consent t ON t.user_id = c.user_id),
    'quizzes', (SELECT coalesce(jsonb_agg(jsonb_build_object('company', q.company, 'role', q.role,
      'questions', q.questions, 'answers', q.answers, 'score', q.score, 'feedback', q.feedback) ORDER BY q.submitted_at, q.id), '[]')
      FROM public.role_assessments q JOIN public.training_consent t ON t.user_id = q.user_id
      WHERE q.submitted_at IS NOT NULL)
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_dataset() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_dataset() TO authenticated;
