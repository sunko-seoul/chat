-- AX Academy Chatbot 보안 강화
-- 작성일: 2026-05-27
-- 목적: qa-inspector 사전 점검 항목 3, 4 반영
--   3) OAuth 토큰 평문 저장 → authenticated 역할에 토큰 컬럼 SELECT 금지 view 분리
--   4) match_documents RPC → auth.uid() = match_user_id 가드 추가

-- ============================================
-- (4) match_documents: SECURITY INVOKER + auth.uid() 가드
-- ============================================
CREATE OR REPLACE FUNCTION public.match_documents(
  query_embedding vector(1536),
  match_user_id uuid,
  match_count int DEFAULT 5,
  match_threshold float DEFAULT 0.7,
  filter_source_types text[] DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  source_type text,
  source_id text,
  content text,
  metadata jsonb,
  similarity float
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- 클라이언트가 match_user_id를 임의로 지정해도 자신의 uid가 아니면 차단.
  -- service_role(서버)에서 호출 시 auth.uid()는 NULL이므로 우회 허용.
  IF auth.uid() IS NOT NULL AND auth.uid() <> match_user_id THEN
    RAISE EXCEPTION 'match_documents: user_id mismatch (auth.uid % <> match_user_id %)',
      auth.uid(), match_user_id
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    dc.id,
    dc.source_type,
    dc.source_id,
    dc.content,
    dc.metadata,
    1 - (dc.embedding <=> query_embedding) AS similarity
  FROM public.document_chunks dc
  WHERE dc.user_id = match_user_id
    AND (filter_source_types IS NULL OR dc.source_type = ANY(filter_source_types))
    AND dc.embedding IS NOT NULL
    AND 1 - (dc.embedding <=> query_embedding) > match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- ============================================
-- (3) OAuth 토큰 노출 차단 — 컬럼 권한 회수 + 안전한 view 제공
--
-- 기존 RLS는 본인 행만 보여주지만, access_token/refresh_token 컬럼까지 함께
-- 노출된다. SELECT 컬럼 권한을 회수하고, frontend는 토큰을 뺀 안전한 view만
-- 조회하도록 한다. INSERT/UPDATE는 서버 라우트(쿠키 세션)에서만 수행하므로
-- authenticated 역할에 토큰 쓰기 권한은 유지한다.
-- ============================================

-- frontend가 사용하는 안전한 view (토큰 미포함)
CREATE OR REPLACE VIEW public.data_source_connections_safe
WITH (security_invoker = true)  -- 호출자 권한으로 RLS 적용
AS
SELECT
  id,
  user_id,
  source_type,
  config,
  synced_at,
  created_at,
  (access_token IS NOT NULL) AS has_token
FROM public.data_source_connections;

GRANT SELECT ON public.data_source_connections_safe TO authenticated;

-- 원본 테이블의 토큰 컬럼은 authenticated 역할에 SELECT 금지.
-- (RLS는 row 단위, GRANT는 column 단위로 직교한다)
REVOKE SELECT ON public.data_source_connections FROM authenticated;
GRANT SELECT (id, user_id, source_type, config, synced_at, created_at)
  ON public.data_source_connections TO authenticated;

-- INSERT/UPDATE/DELETE는 기존 RLS 정책으로 본인 행만 가능 — 권한은 유지
GRANT INSERT, UPDATE, DELETE ON public.data_source_connections TO authenticated;

-- service_role은 토큰 컬럼 포함 전체 접근 (서버 라우트에서 토큰 사용)
GRANT ALL ON public.data_source_connections TO service_role;

COMMENT ON VIEW public.data_source_connections_safe IS
  'authenticated 역할이 OAuth 토큰을 보지 못하도록 분리한 view. 프론트엔드는 이 view만 SELECT 한다.';
COMMENT ON COLUMN public.data_source_connections.access_token IS
  'OAuth access_token. authenticated 역할에는 SELECT 권한 없음 (service_role 또는 서버 라우트에서만 접근).';
COMMENT ON COLUMN public.data_source_connections.refresh_token IS
  'OAuth refresh_token. authenticated 역할에는 SELECT 권한 없음.';
