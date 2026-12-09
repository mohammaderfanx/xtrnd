// Server-only Phase 5 engines: image understanding, Skeptic verification, plugin delivery, creator dossiers.
import { streamResponse } from "@lovable.dev/ai-gateway";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isSafePluginUrl, parseVerdict, signPayload } from "./phase5-rules";

type Admin = SupabaseClient<Database>;
type Content = { type: "input_text"; text: string } | { type: "input_image"; image_url: string; detail: "low" };

async function streamText(instructions: string, content: Content[]) {
  const stream = await streamResponse({
    model: "openai/gpt-6-astra", instructions, reasoning: { effort: "low" },
    input: [{ role: "user", content }],
  });
  let out = "";
  for await (const ev of stream) {
    const e = ev as { type?: string; delta?: string };
    if (e.type === "response.output_text.delta" && e.delta) out += e.delta;
  }
  return out.trim();
}

/** Describe chart/photo images on up to `limit` items so their content becomes searchable. */
export async function describePendingImages(admin: Admin, limit = 4) {
  const { data } = await admin.from("trending_items").select("id, media_urls").is("media_description", null).not("media_urls", "eq", "{}").limit(limit);
  let done = 0;
  for (const it of data ?? []) {
    try {
      const imgs = it.media_urls.filter((u) => /^https:\/\//.test(u)).slice(0, 4);
      const text = await streamText(
        "Describe these images from an X.com post for search indexing. Transcribe any visible text and chart labels/numbers, then summarize what is shown in 2-3 sentences. Plain text, under 120 words. Do not guess beyond what is visible.",
        [{ type: "input_text", text: "Images:" }, ...imgs.map((u) => ({ type: "input_image" as const, image_url: u, detail: "low" as const }))],
      );
      await admin.from("trending_items").update({ media_description: text.slice(0, 1500) || "(no readable content)" }).eq("id", it.id);
      await admin.from("embedding_queue").upsert({ item_id: it.id, attempts: 0 });
      done++;
    } catch (e) {
      console.error("image describe failed", it.id, e);
      await admin.from("trending_items").update({ media_description: "(image unavailable)" }).eq("id", it.id);
    }
  }
  return done;
}

/** Skeptic agent: fact-check claims in each picked post that has no verdict yet. */
export async function verifyItems(admin: Admin, itemIds: string[]) {
  if (!itemIds.length) return 0;
  const { data: done } = await admin.from("item_verifications").select("item_id").in("item_id", itemIds);
  const checked = new Set((done ?? []).map((d) => d.item_id));
  const todo = itemIds.filter((id) => !checked.has(id)).slice(0, 5);
  if (!todo.length) return 0;
  const { data: items } = await admin.from("trending_items").select("id, title_or_snippet, author_handle, media_description").in("id", todo);
  let n = 0;
  for (const it of items ?? []) {
    try {
      const raw = await streamText(
        "You are the Skeptic, a careful fact-checker. Judge whether the factual claims in this X.com post are well-supported by widely known public information. " +
        "Reply with JSON only: {\"verdict\":\"verified\"|\"disputed\"|\"unverified\",\"confidence\":0-1,\"rationale\":\"one or two sentences\"}. " +
        "Use 'unverified' for opinions, predictions or claims you cannot check. Never invent sources.",
        [{ type: "input_text", text: `Author: ${it.author_handle}\nPost: ${it.title_or_snippet.slice(0, 2000)}${it.media_description ? `\nImage content: ${it.media_description}` : ""}` }],
      );
      const v = parseVerdict(raw);
      await admin.from("item_verifications").upsert({ item_id: it.id, ...v, checked_at: new Date().toISOString() });
      n++;
    } catch (e) { console.error("skeptic failed", it.id, e); }
  }
  return n;
}

/** Deliver agent hits to the agent owner's enabled plugins, once per install/item/event, HMAC-signed. */
export async function deliverToPlugins(admin: Admin, ownerId: string, agentName: string, itemIds: string[]) {
  if (!itemIds.length) return 0;
  const { data: installs } = await admin.from("plugin_installs").select("id, signing_secret, plugins(webhook_url, events)").eq("user_id", ownerId).eq("enabled", true);
  const active = (installs ?? []).filter((i) => i.plugins?.events.includes("agent.hit") && isSafePluginUrl(i.plugins.webhook_url));
  if (!active.length) return 0;
  const [{ data: items }, { data: verdicts }] = await Promise.all([
    admin.from("trending_items").select("id, external_url, title_or_snippet, author_handle, category, type, media_description").in("id", itemIds),
    admin.from("item_verifications").select("item_id, verdict").in("item_id", itemIds),
  ]);
  const verdictByItem = new Map((verdicts ?? []).map((v) => [v.item_id, v.verdict]));
  let sent = 0;
  for (const ins of active) {
    const plugin = ins.plugins;
    if (!plugin) continue;
    for (const it of items ?? []) {
      const { error: dup } = await admin.from("plugin_deliveries").insert({ install_id: ins.id, item_id: it.id, event: "agent.hit" });
      if (dup) continue; // already delivered
      const body = JSON.stringify({ event: "agent.hit", agent: agentName, item: { ...it, verdict: verdictByItem.get(it.id) ?? null }, sent_at: new Date().toISOString() });
      let status = 0;
      try {
        const sig = await signPayload(ins.signing_secret, body);
        const r = await fetch(plugin.webhook_url, { method: "POST", headers: { "content-type": "application/json", "x-xtrnd-signature": `sha256=${sig}` }, body });
        status = r.status;
        if (r.ok) sent++;
      } catch { status = 0; }
      await admin.from("plugin_deliveries").update({ status }).eq("install_id", ins.id).eq("item_id", it.id).eq("event", "agent.hit");
    }
  }
  return sent;
}

/** Creator dossier, cached for 7 days. */
export async function buildDossier(admin: Admin, handle: string) {
  const { data: cached } = await admin.from("entity_dossiers").select("*").eq("handle", handle).maybeSingle();
  if (cached && Date.now() - new Date(cached.generated_at).getTime() < 7 * 864e5) return cached;
  const { data: items } = await admin.from("trending_items").select("title_or_snippet, category, type, created_at").ilike("author_handle", handle).order("created_at", { ascending: false }).limit(15);
  if (!items?.length) return null;
  const raw = await streamText(
    "Write a concise intelligence dossier on this X.com creator using only the posts given. Reply JSON only: {\"summary\":\"3-4 sentences: who they seem to be, what they cover, signal quality\",\"themes\":[\"3-6 short themes\"]}. Do not invent biography.",
    [{ type: "input_text", text: `Creator: ${handle}\n\n${items.map((i) => `- [${i.type}/${i.category}] ${i.title_or_snippet.slice(0, 400)}`).join("\n")}` }],
  );
  let summary = raw, themes: string[] = [];
  try { const j = JSON.parse(raw.replace(/^```(json)?|```$/g, "").trim()); summary = String(j.summary ?? raw); themes = Array.isArray(j.themes) ? j.themes.map(String).slice(0, 6) : []; } catch {}
  const { data: row } = await admin.from("entity_dossiers").upsert({ handle, summary: summary.slice(0, 1500), themes, item_count: items.length, generated_at: new Date().toISOString() }).select("*").single();
  return row;
}
