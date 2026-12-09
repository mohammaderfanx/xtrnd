import type { Item, Metrics, Velocity } from "@/lib/xtrnd";

export const metricsOf = (i: Pick<Item, "metrics">) => i.metrics as unknown as Metrics;

export type Snap = { item_id: string; recorded_at: string; views_count: number };

/** Viral: >=40% of views landed in the last 6h. Rising: >=30% in 24h. Evergreen: high save-to-view ratio or older proven item. */
export function velocityOf(item: Item, history: readonly Snap[], saves: number, now = Date.now()): Velocity {
  const m = metricsOf(item);
  const snaps = history.filter((h) => h.item_id === item.id);
  const viewsAt = (hoursAgo: number) => {
    const cut = now - hoursAgo * 3600e3;
    if (new Date(item.created_at).getTime() >= cut) return 0;
    const before = snaps.filter((s) => new Date(s.recorded_at).getTime() <= cut);
    const last = before.at(-1);
    return last ? Number(last.views_count) : null;
  };
  const v6 = viewsAt(6), v24 = viewsAt(24);
  if (m.views > 0 && v6 !== null && (m.views - v6) / m.views >= 0.4 && m.views >= 250_000) return "Viral";
  if (m.views > 0 && v24 !== null && (m.views - v24) / m.views >= 0.3) return "Rising";
  const ageH = (now - new Date(item.created_at).getTime()) / 3600e3;
  if ((m.views && saves / m.views >= 1e-5) || (ageH > 48 && m.engagement_score >= 80)) return "Evergreen";
  return null;
}


/** Index snapshots once per refresh, rather than scanning all history for every item. */
export function velocitiesOf(items: readonly Item[], history: readonly Snap[], saves: Record<string, number>, now = Date.now()) {
  const byItem = new Map<string, Snap[]>();
  for (const snap of history) {
    const group = byItem.get(snap.item_id);
    if (group) group.push(snap); else byItem.set(snap.item_id, [snap]);
  }
  return Object.fromEntries(items.map((item) => [item.id, velocityOf(item, byItem.get(item.id) ?? [], saves[item.id] ?? 0, now)]));
}
