import type { Database } from "@/integrations/supabase/types";

// Full item contract for readers; API consumers omit media and submission metadata.
export const ITEM_COLUMNS = "id, type, category, title_or_snippet, author_handle, author_name, author_avatar, external_url, metrics, media_urls, media_description, submitted_by, created_at, rank_score";
export const API_ITEM_COLUMNS = "id, type, category, title_or_snippet, author_handle, author_name, author_avatar, external_url, metrics, created_at, rank_score";
export type ApiItem = Pick<Database["public"]["Tables"]["trending_items"]["Row"], "id" | "type" | "category" | "title_or_snippet" | "author_handle" | "author_name" | "author_avatar" | "external_url" | "metrics" | "created_at" | "rank_score">;
