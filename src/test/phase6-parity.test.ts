import { describe, expect, it } from "vitest";
import { compileRules, filterItems, fuzzy } from "@/lib/engine/query-compiler";
import { velocitiesOf } from "@/lib/math/telemetry";
import type { Item } from "@/lib/xtrnd";

const now = Date.parse("2026-12-09T12:00:00Z");
const item = (id: string, over: Partial<Item> = {}) => ({ id, type: "Post", category: "AI & Tech", title_or_snippet: "Local LLM on Apple Silicon", author_handle: "@ana", author_name: "Ana", author_avatar: null, external_url: "https://x.com/ana", metrics: { likes: 1, retweets: 1, views: 1000, engagement_score: 50 }, media_urls: [], media_description: null, submitted_by: null, created_at: "2026-12-09T00:00:00Z", rank_score: 1, ...over }) as Item;

describe("Phase 6 parity", () => {
  it("keeps fuzzy subsequence matching", () => { expect(fuzzy("Apple silicon", "slcn")).toBe(true); expect(fuzzy("Apple", "zz")).toBe(false); });
  it("filters and sorts exactly like the feed", () => {
    const r = filterItems([item("a", { rank_score: 1 }), item("b", { rank_score: 9 }), item("c", { type: "Thread" })], { q: "", tab: "Post", cat: "", time: 0, sort: "rank", velocity: {}, now });
    expect(r.map((i) => i.id)).toEqual(["b", "a"]);
  });
  it("keeps AI result order", () => {
    expect(filterItems([item("a"), item("b")], { q: "", tab: "All", cat: "", time: 0, sort: "rank", velocity: {}, aiIds: ["b", "a"] }).map((i) => i.id)).toEqual(["b", "a"]);
  });
  it("keeps feed rule semantics", () => {
    expect(compileRules({ keywords: ["llm", "apple"], match: "all", handles: ["ana"] })(item("a"))).toBe(true);
    expect(compileRules({ exclude: ["apple"] })(item("a"))).toBe(false);
  });
  it("labels viral items from snapshots", () => {
    const i = item("v", { created_at: "2026-12-01T00:00:00Z", metrics: { likes: 0, retweets: 0, views: 300000, engagement_score: 0 } });
    expect(velocitiesOf([i], [{ item_id: "v", recorded_at: "2026-12-09T05:00:00Z", views_count: 100000 }], {}, now)["v"]).toBe("Viral");
  });
});
