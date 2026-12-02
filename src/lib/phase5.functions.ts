import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Creator dossier (cached 7 days). Signed-in only. */
export const getDossier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ handle: z.string().trim().regex(/^@?[A-Za-z0-9_]{1,30}$/) }).parse(d))
  .handler(async ({ data }) => {
    const handle = data.handle.startsWith("@") ? data.handle : `@${data.handle}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { buildDossier } = await import("./phase5.server");
    try {
      const d = await buildDossier(supabaseAdmin, handle);
      if (!d) return { ok: false as const, error: "No posts from this creator yet." };
      return { ok: true as const, dossier: d };
    } catch (e) {
      console.error("dossier failed", e);
      return { ok: false as const, error: "Couldn't build the dossier. Try again shortly." };
    }
  });

/** Send a signed sample event to one of the caller's installed plugins. */
export const testPlugin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ installId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: ins } = await context.supabase.from("plugin_installs").select("id, signing_secret, plugins(webhook_url)").eq("id", data.installId).maybeSingle();
    if (!ins?.plugins) return { ok: false as const, error: "Plugin not installed" };
    const { isSafePluginUrl, signPayload } = await import("./phase5-rules");
    if (!isSafePluginUrl(ins.plugins.webhook_url)) return { ok: false as const, error: "Plugin address isn't allowed" };
    const body = JSON.stringify({ event: "test", item: { title_or_snippet: "Xtrnd plugin test", external_url: "https://x.com" }, sent_at: new Date().toISOString() });
    try {
      const r = await fetch(ins.plugins.webhook_url, { method: "POST", headers: { "content-type": "application/json", "x-xtrnd-signature": `sha256=${await signPayload(ins.signing_secret, body)}` }, body });
      return { ok: r.ok, status: r.status, ...(r.ok ? {} : { error: `Plugin replied ${r.status}` }) };
    } catch {
      return { ok: false as const, error: "Couldn't reach the plugin" };
    }
  });
