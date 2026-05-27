-- AX Academy Chatbot RLS 정책
-- 작성일: 2026-05-27
-- 목적: 사용자별 데이터 격리 (자신의 데이터만 접근 가능)

-- ============================================
-- RLS 활성화
-- ============================================
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_source_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;

-- ============================================
-- conversations 정책: 본인 소유 대화만 CRUD
-- ============================================
DROP POLICY IF EXISTS "conv_select_own" ON public.conversations;
CREATE POLICY "conv_select_own"
  ON public.conversations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "conv_insert_own" ON public.conversations;
CREATE POLICY "conv_insert_own"
  ON public.conversations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "conv_update_own" ON public.conversations;
CREATE POLICY "conv_update_own"
  ON public.conversations FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "conv_delete_own" ON public.conversations;
CREATE POLICY "conv_delete_own"
  ON public.conversations FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================
-- messages 정책: 본인 소유 대화의 메시지만 접근
-- ============================================
DROP POLICY IF EXISTS "msg_select_own" ON public.messages;
CREATE POLICY "msg_select_own"
  ON public.messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "msg_insert_own" ON public.messages;
CREATE POLICY "msg_insert_own"
  ON public.messages FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id AND c.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "msg_delete_own" ON public.messages;
CREATE POLICY "msg_delete_own"
  ON public.messages FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = messages.conversation_id AND c.user_id = auth.uid()
    )
  );

-- ============================================
-- data_source_connections 정책: 본인 연결만 CRUD
-- ============================================
DROP POLICY IF EXISTS "dsc_select_own" ON public.data_source_connections;
CREATE POLICY "dsc_select_own"
  ON public.data_source_connections FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "dsc_insert_own" ON public.data_source_connections;
CREATE POLICY "dsc_insert_own"
  ON public.data_source_connections FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "dsc_update_own" ON public.data_source_connections;
CREATE POLICY "dsc_update_own"
  ON public.data_source_connections FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "dsc_delete_own" ON public.data_source_connections;
CREATE POLICY "dsc_delete_own"
  ON public.data_source_connections FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================
-- document_chunks 정책: 본인 데이터만 접근
-- (insert/delete는 서버 측 service_role에서 처리)
-- ============================================
DROP POLICY IF EXISTS "doc_select_own" ON public.document_chunks;
CREATE POLICY "doc_select_own"
  ON public.document_chunks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "doc_insert_own" ON public.document_chunks;
CREATE POLICY "doc_insert_own"
  ON public.document_chunks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "doc_delete_own" ON public.document_chunks;
CREATE POLICY "doc_delete_own"
  ON public.document_chunks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
