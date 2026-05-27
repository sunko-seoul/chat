-- AX Academy Chatbot — match_documents RPC 시그니처 강화
-- 작성일: 2026-05-27
-- 목적: qa-inspector FAIL #4 반영
--   match_user_id 파라미터를 제거하고 함수 본문에서 auth.uid()를 직접 사용.
--   서버 라우트(service_role)는 임의의 user_id로 검색할 수 있어야 하므로
--   override_user_id 파라미터를 옵셔널로 분리하고, authenticated 호출에서는
--   override 사용을 차단한다.
--
-- 이전 003 마이그레이션의 가드(IF auth.uid() <> match_user_id)는 동작은 했지만,
-- 클라이언트가 user_id를 인자로 넘기는 시그니처 자체가 오용을 유발할 수 있어
-- 시그니처에서 제거한다.

-- 003 버전(match_user_id 필수 파라미터) 명시적으로 제거
DROP FUNCTION IF EXISTS public.match_documents(
  vector(1536), uuid, int, float, text[]
);

CREATE OR REPLACE FUNCTION public.match_documents(
  query_embedding vector(1536),
  match_count int DEFAULT 5,
  match_threshold float DEFAULT 0.7,
  filter_source_types text[] DEFAULT NULL,
  override_user_id uuid DEFAULT NULL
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
DECLARE
  effective_user_id uuid;
BEGIN
  -- authenticated 사용자는 항상 자신의 데이터만 검색. override_user_id는 무시한다.
  -- service_role(서버 라우트)는 auth.uid()가 NULL이므로 override_user_id를 사용.
  IF auth.uid() IS NOT NULL THEN
    effective_user_id := auth.uid();
  ELSIF override_user_id IS NOT NULL THEN
    effective_user_id := override_user_id;
  ELSE
    RAISE EXCEPTION 'match_documents: user_id required (auth.uid() is NULL and override_user_id is NULL)'
      USING ERRCODE = '22023';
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
  WHERE dc.user_id = effective_user_id
    AND (filter_source_types IS NULL OR dc.source_type = ANY(filter_source_types))
    AND dc.embedding IS NOT NULL
    AND 1 - (dc.embedding <=> query_embedding) > match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

COMMENT ON FUNCTION public.match_documents IS
  'pgvector 유사도 검색. authenticated 호출은 auth.uid()로 강제, service_role 호출만 override_user_id 사용 가능.';
