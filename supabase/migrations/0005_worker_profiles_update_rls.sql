-- Allow workers to update their own availability on worker_profiles
DROP POLICY IF EXISTS worker_profiles_update_own ON public.worker_profiles;
CREATE POLICY worker_profiles_update_own ON public.worker_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.current_user_role() = 'worker')
  WITH CHECK (user_id = auth.uid() AND public.current_user_role() = 'worker');
