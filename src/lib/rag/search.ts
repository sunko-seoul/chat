import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, MessageSource, SourceType } from '@/types/database';
import { createEmbedding } from './embedding';

export interface RagChunk {
  id: string;
  source_type: SourceType;
  source_id: string;
  content: string;
  metadata: Record<string, unknown>;
  similarity: number;
}

/**
 * 사용자 질의에 대해 pgvector 유사도 검색을 수행한다.
 * RPC는 호출자의 auth.uid()로 user_id를 강제 판정한다.
 * (service_role 호출 시에만 override_user_id 사용 — 현재 API는 사용자 세션 클라이언트만 사용)
 */
export async function searchUserDocuments(
  supabase: SupabaseClient<Database>,
  params: {
    query: string;
    sourceFilter?: SourceType[];
    limit?: number;
    threshold?: number;
  },
): Promise<RagChunk[]> {
  const embedding = await createEmbedding(params.query);

  const { data, error } = await supabase.rpc('match_documents', {
    query_embedding: embedding,
    match_count: params.limit ?? 5,
    match_threshold: params.threshold ?? 0.5,
    filter_source_types: params.sourceFilter ?? null,
  });

  if (error) {
    console.error('match_documents RPC failed', error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    source_type: row.source_type,
    source_id: row.source_id,
    content: row.content,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    similarity: row.similarity,
  }));
}

/**
 * 검색된 청크를 LLM 컨텍스트와 응답용 sources 메타데이터로 변환.
 */
export function chunksToContext(chunks: RagChunk[]): {
  contextBlock: string;
  sources: MessageSource[];
} {
  if (chunks.length === 0) {
    return { contextBlock: '(관련 데이터 없음)', sources: [] };
  }

  const contextBlock = chunks
    .map((c, i) => {
      const meta = c.metadata as Record<string, unknown>;
      const title = (meta.title as string | undefined) ?? c.source_id;
      return `[${i + 1}] (${c.source_type} | ${title})\n${c.content}`;
    })
    .join('\n\n---\n\n');

  const sources: MessageSource[] = chunks.map((c) => {
    const meta = c.metadata as Record<string, unknown>;
    return {
      source_type: c.source_type,
      source_id: c.source_id,
      title: (meta.title as string | undefined) ?? undefined,
      url: (meta.url as string | undefined) ?? undefined,
      snippet: c.content.slice(0, 200),
    };
  });

  return { contextBlock, sources };
}
