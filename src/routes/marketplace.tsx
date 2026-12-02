import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/xtrnd";
import { testPlugin } from "@/lib/phase5.functions";
import { isSafePluginUrl } from "@/lib/phase5-rules";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
      { title: "Plugin Marketplace — Xtrnd" },
      { name: "description", content: "Install webhook plugins that receive every post your Xtrnd agents pick, signed and verified." },
      { property: "og:title", content: "Plugin Marketplace — Xtrnd" },
      { property: "og:description", content: "Pipe agent-picked X.com signals into your own tools with signed webhook plugins." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Marketplace,
});

function Marketplace() {
  const { session, ready } = useSession();
  const uid = session?.user.id;
  const qc = useQueryClient();
  const runTest = useServerFn(testPlugin);
  const [form, setForm] = useState({ name: "", description: "", webhook_url: "" });
  const [reveal, setReveal] = useState<string | null>(null);

  const { data: plugins = [] } = useQuery({ queryKey: ["plugins", uid], enabled: !!uid, queryFn: async () => (await supabase.from("plugins").select("*").order("created_at", { ascending: false })).data ?? [] });
  const { data: installs = [] } = useQuery({ queryKey: ["installs", uid], enabled: !!uid, queryFn: async () => (await supabase.from("plugin_installs").select("*").order("created_at")).data ?? [] });
  const { data: deliveries = [] } = useQuery({ queryKey: ["deliveries", uid], enabled: !!uid, queryFn: async () => (await supabase.from("plugin_deliveries").select("id, install_id, event, status, created_at").order("created_at", { ascending: false }).limit(20)).data ?? [] });
  const refresh = () => ["plugins", "installs", "deliveries"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const publish = useMutation({
    mutationFn: async () => {
      if (!isSafePluginUrl(form.webhook_url)) throw new Error("Use a public https:// address.");
      const { error } = await supabase.from("plugins").insert({ name: form.name.trim(), description: form.description.trim(), webhook_url: form.webhook_url.trim() });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Plugin published"); setForm({ name: "", description: "", webhook_url: "" }); refresh(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't publish"),
  });
  const install = useMutation({
    mutationFn: async (plugin_id: string) => { const { error } = await supabase.from("plugin_installs").insert({ plugin_id }); if (error) throw error; },
    onSuccess: () => { toast.success("Installed — your agents' picks will be sent to it"); refresh(); },
    onError: () => toast.error("Couldn't install"),
  });
  const uninstall = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("plugin_installs").delete().eq("id", id); if (error) throw error; },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("plugins").delete().eq("id", id); if (error) throw error; },
    onSuccess: refresh,
  });
  const test = useMutation({
    mutationFn: (installId: string) => runTest({ data: { installId } }),
    onSuccess: (r) => r.ok ? toast.success(`Plugin replied ${r.status}`) : toast.error(r.error ?? "Test failed"),
  });

  if (ready && !session) return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Plugin Marketplace</h1>
      <p className="mt-3 text-muted-foreground">Plugins receive every post your agents pick. <Link to="/auth" className="text-pro underline">Sign in</Link> to browse and install.</p>
    </main>
  );

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Plugin Marketplace</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Plugins are web addresses. When one of your agents picks a post, Xtrnd sends it there with its Skeptic verdict, signed with your private secret. No outside code runs inside Xtrnd.</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <section>
          <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Available plugins ({plugins.length})</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {plugins.length === 0 && <p className="text-sm text-muted-foreground">No plugins yet. Publish the first one.</p>}
            {plugins.map((p) => {
              const ins = installs.find((i) => i.plugin_id === p.id);
              return (
                <article key={p.id} className="flex flex-col gap-3 rounded-lg border bg-card p-4">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <h3 className="truncate font-semibold">{p.name}</h3>
                    {p.author_id === uid && <span className="font-mono text-[10px] uppercase text-pro">yours</span>}
                  </div>
                  <p className="flex-1 text-sm text-muted-foreground">{p.description || "No description."}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{new URL(p.webhook_url).host}</p>
                  <div className="flex flex-wrap gap-2 text-sm">
                    {ins ? (<>
                      <button onClick={() => test.mutate(ins.id)} disabled={test.isPending} className="rounded-md border px-3 py-1.5 hover:bg-accent">Send test</button>
                      <button onClick={() => setReveal(reveal === ins.id ? null : ins.id)} className="rounded-md border px-3 py-1.5 hover:bg-accent">{reveal === ins.id ? "Hide secret" : "Signing secret"}</button>
                      <button onClick={() => uninstall.mutate(ins.id)} className="rounded-md px-3 py-1.5 text-muted-foreground hover:text-foreground">Uninstall</button>
                    </>) : (
                      <button onClick={() => install.mutate(p.id)} disabled={install.isPending} className="rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:opacity-90">Install</button>
                    )}
                    {p.author_id === uid && <button onClick={() => remove.mutate(p.id)} className="ml-auto rounded-md px-2 py-1.5 text-muted-foreground hover:text-hot">Delete</button>}
                  </div>
                  {ins && reveal === ins.id && <code className="break-all rounded bg-muted p-2 font-mono text-[11px]">{ins.signing_secret}</code>}
                </article>
              );
            })}
          </div>

          <h2 className="mt-10 font-mono text-xs uppercase tracking-wider text-muted-foreground">Recent deliveries</h2>
          <div className="mt-3 overflow-hidden rounded-lg border font-mono text-xs">
            {deliveries.length === 0 && <p className="p-3 text-muted-foreground">Nothing sent yet.</p>}
            {deliveries.map((d) => {
              const name = plugins.find((p) => p.id === installs.find((i) => i.id === d.install_id)?.plugin_id)?.name ?? "Plugin";
              return <div key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b px-3 py-2 last:border-b-0">
                <span className="truncate">{name} · {d.event}</span>
                <span className={d.status && d.status < 300 ? "text-signal" : "text-hot"}>{d.status || "failed"}</span>
                <span className="text-muted-foreground">{new Date(d.created_at).toLocaleString()}</span>
              </div>;
            })}
          </div>
        </section>

        <aside className="h-fit rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Publish a plugin</h2>
          <form className="mt-3 flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); publish.mutate(); }}>
            <label className="text-sm">Name<input required minLength={2} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border bg-background px-3 py-2" /></label>
            <label className="text-sm">What it does<textarea maxLength={500} rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-md border bg-background px-3 py-2" /></label>
            <label className="text-sm">Web address (https)<input required type="url" placeholder="https://example.com/xtrnd" value={form.webhook_url} onChange={(e) => setForm({ ...form, webhook_url: e.target.value })} className="mt-1 w-full rounded-md border bg-background px-3 py-2 font-mono text-xs" /></label>
            <button disabled={publish.isPending} className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Publish</button>
          </form>
          <p className="mt-4 text-xs text-muted-foreground">Each delivery carries an <code className="font-mono">x-xtrnd-signature: sha256=…</code> header: an HMAC of the body using the installer's signing secret.</p>
        </aside>
      </div>
    </main>
  );
}
