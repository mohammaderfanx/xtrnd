import { supabase } from "@/integrations/supabase/client";
import type { Item } from "@/lib/xtrnd";
import { ITEM_COLUMNS } from "./projections";

export const itemsQuery = {
  queryKey: ["items"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("trending_items").select(ITEM_COLUMNS).order("created_at", { ascending: false });
    if (error) throw error;
    return data as unknown as Item[];
  },
};

export const historyQuery = {
  queryKey: ["history"],
  staleTime: 60_000,
  queryFn: async () => {
    const since = new Date(Date.now() - 25 * 3600e3).toISOString();
    const { data, error } = await supabase.from("item_analytics_history")
      .select("item_id, recorded_at, views_count").gte("recorded_at", since).order("recorded_at");
    if (error) throw error;
    return data;
  },
};

export const savesQuery = {
  queryKey: ["saves"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("bookmark_counts");
    if (error) throw error;
    return Object.fromEntries((data ?? []).map((r) => [r.item_id, Number(r.saves)])) as Record<string, number>;
  },
};

export const curatorsQuery = {
  queryKey: ["curators"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("curator_profiles").select("id, handle, reputation_score, submissions_count, is_verified_curator, created_at").order("reputation_score", { ascending: false });
    if (error) throw error;
    return data;
  },
};

export const verificationsQuery = {
  queryKey: ["verifications"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.from("item_verifications").select("item_id, verdict, confidence, rationale");
    if (error) throw error;
    return Object.fromEntries((data ?? []).map((r) => [r.item_id, r])) as Record<string, { verdict: "verified" | "disputed" | "unverified"; confidence: number; rationale: string }>;
  },
};
