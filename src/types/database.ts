/**
 * Supabase DB 타입 정의 (수동 작성)
 * 마이그레이션 변경 시 함께 갱신해야 함.
 * supabase gen types typescript 명령으로 자동 생성도 가능하다.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type SourceType = 'notion' | 'slack' | 'google_calendar' | 'ruido';
export type MessageRole = 'user' | 'assistant';

export interface MessageSource {
  source_type: SourceType;
  source_id: string;
  title?: string;
  url?: string;
  snippet?: string;
}

export interface Database {
  public: {
    Tables: {
      conversations: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: MessageRole;
          content: string;
          sources: MessageSource[];
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: MessageRole;
          content: string;
          sources?: MessageSource[];
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          role?: MessageRole;
          content?: string;
          sources?: MessageSource[];
          created_at?: string;
        };
        Relationships: [];
      };
      data_source_connections: {
        Row: {
          id: string;
          user_id: string;
          source_type: SourceType;
          access_token: string | null;
          refresh_token: string | null;
          config: Json;
          synced_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source_type: SourceType;
          access_token?: string | null;
          refresh_token?: string | null;
          config?: Json;
          synced_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          source_type?: SourceType;
          access_token?: string | null;
          refresh_token?: string | null;
          config?: Json;
          synced_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      document_chunks: {
        Row: {
          id: string;
          user_id: string;
          source_type: SourceType;
          source_id: string;
          content: string;
          embedding: number[] | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          source_type: SourceType;
          source_id: string;
          content: string;
          embedding?: number[] | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          source_type?: SourceType;
          source_id?: string;
          content?: string;
          embedding?: number[] | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      // security_invoker view. 원본 테이블 컬럼을 그대로 SELECT하므로 nullability 유지.
      // Relationships는 postgrest-js의 GenericNonUpdatableView 시그니처 요구.
      data_source_connections_safe: {
        Row: {
          id: string;
          user_id: string;
          source_type: SourceType;
          config: Json;
          synced_at: string | null;
          created_at: string;
          has_token: boolean;
        };
        Relationships: [];
      };
    };
    Functions: {
      match_documents: {
        Args: {
          query_embedding: number[];
          match_count?: number;
          match_threshold?: number;
          filter_source_types?: SourceType[] | null;
          override_user_id?: string | null;
        };
        Returns: {
          id: string;
          source_type: SourceType;
          source_id: string;
          content: string;
          metadata: Json;
          similarity: number;
        }[];
      };
    };
  };
}
