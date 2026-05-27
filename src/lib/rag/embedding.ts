import { embed } from 'ai';

/**
 * 1536차원 텍스트 임베딩 생성.
 * Vercel AI Gateway 경유 openai/text-embedding-3-small 사용 (1536 dims).
 * @ai-sdk/openai 패키지 불필요 — gateway 문자열 모델 ID 직접 사용.
 */
export async function createEmbedding(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: 'openai/text-embedding-3-small',
    value: text,
  });
  return embedding;
}
