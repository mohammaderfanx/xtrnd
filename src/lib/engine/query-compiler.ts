import type { Item } from "@/lib/xtrnd";
import { metricsOf } from "@/lib/math/telemetry";

/** Fuzzy match: every query token must appear, or be a subsequence of the haystack word. */
export function compileFuzzy(q: string) {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  return (hay: string) => {
  const h = hay.toLowerCase();
  const words = h.split(/\s+/);
  return tokens.every((tok) => {
    if (h.includes(tok)) return true;
    return words.some((w) => { let i = 0; for (const c of w) if (c === tok[i]) i++; return i === tok.length && tok.length > 2; });
  });
  };
}

export const fuzzy = (hay: string, q: string) => compileFuzzy(q)(hay);

export function filterItems(data: readonly Item[], options: { q: string; tab: string; cat: string; time: number; sort: "rank" | "score"; velocity: Record<string, string | null>; aiIds?: readonly string[]; now?: number }) {
  if (options.aiIds) {
    const byId = new Map<string, Item[]>();
    for (const item of data) { const group = byId.get(item.id); if (group) group.push(item); else byId.set(item.id, [item]); }
    return options.aiIds.flatMap((id) => byId.get(id) ?? []);
  }
  const now = options.now ?? Date.now();
  const match = compileFuzzy(options.q);
  return data.filter((i) =>
    (options.tab === "All" || i.type === options.tab) &&
    (!options.cat || i.category === options.cat) &&
    (!options.time || now - new Date(i.created_at).getTime() <= options.time * 3600e3) &&
    (!options.q.trim() || match(`${i.title_or_snippet} ${i.author_handle} ${i.author_name ?? ""} ${i.category} ${i.type} ${options.velocity[i.id] ?? ""}`))
  ).sort((a, b) => options.sort === "rank" ? (b.rank_score ?? 0) - (a.rank_score ?? 0) : metricsOf(b).engagement_score - metricsOf(a).engagement_score);
}

export type Rules = { keywords?: string[]; exclude?: string[]; match?: "any" | "all"; min_engagement?: number; categories?: string[]; handles?: string[]; types?: string[] };
export type ItemLite = { id: string; title_or_snippet: string; author_handle: string; category: string; type: string; external_url: string; metrics: unknown };

export function compileRules(r: Rules) {
  const handles = r.handles?.map((h) => h.toLowerCase().replace(/^@?/, "@"));
  const excluded = r.exclude?.filter(Boolean).map((k) => k.toLowerCase());
  const keywords = (r.keywords ?? []).filter(Boolean).map((k) => k.toLowerCase());
  return (item: ItemLite) => {
    const text = `${item.title_or_snippet} ${item.author_handle}`.toLowerCase();
    const score = Number((item.metrics as { engagement_score?: number })?.engagement_score ?? 0);
    if (r.min_engagement && score < r.min_engagement) return false;
    if (r.categories?.length && !r.categories.includes(item.category)) return false;
    if (r.types?.length && !r.types.includes(item.type)) return false;
    if (handles?.length && !handles.includes(item.author_handle.toLowerCase())) return false;
    if (excluded?.some((k) => text.includes(k))) return false;
    return !keywords.length || (r.match === "all" ? keywords.every((k) => text.includes(k)) : keywords.some((k) => text.includes(k)));
  };
}
export const matchesRules = (item: ItemLite, rules: Rules) => compileRules(rules)(item);
