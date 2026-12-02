import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDossier } from "@/lib/phase5.functions";
import { itemsQuery, useSession } from "@/lib/xtrnd";
import { TrendCard } from "@/components/TrendCard";
import { useBookmarks } from "@/lib/bookmarks";

export const Route = createFileRoute("/dossier/$handle")({
  head: ({ params }) => ({
    meta: [
      { title: `@${params.handle} dossier — Xtrnd` },
      { name: "description", content: `AI intelligence dossier on @${params.handle}: themes, signal quality and top posts on Xtrnd.` },
      { property: "og:title", content: `@${params.handle} dossier — Xtrnd` },
      { property: "og:description", content: `What @${params.handle} covers on X.com, summarized by AI.` },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DossierPage,
});

function DossierPage() {
  const { handle } = Route.useParams();
  const { session, ready } = useSession();
  const fetchDossier = useServerFn(getDossier);
  const { data: items = [] } = useQuery(itemsQuery);
  const { ids, toggle } = useBookmarks();
  const mine = items.filter((i) => i.author_handle.toLowerCase() === `@${handle}`.toLowerCase());
  const { data, isFetching } = useQuery({
    queryKey: ["dossier", handle.toLowerCase()], enabled: !!session, staleTime: 3600e3,
    queryFn: () => fetchDossier({ data: { handle } }),
  });
  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">Entity dossier</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">@{handle}</h1>
      <section className="mt-6 rounded-lg border bg-card p-5">
        {!ready ? null : !session ? (
          <p className="text-sm text-muted-foreground"><Link to="/auth" className="text-pro underline">Sign in</Link> to read the AI dossier.</p>
        ) : isFetching && !data ? (
          <p className="animate-pulse font-mono text-sm text-muted-foreground">Compiling dossier…</p>
        ) : data?.ok ? (
          <>
            <p className="leading-relaxed">{data.dossier.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">{data.dossier.themes.map((t) => <span key={t} className="rounded-sm border px-2 py-0.5 font-mono text-xs text-pro">{t}</span>)}</div>
            <p className="mt-4 font-mono text-[11px] text-muted-foreground">Based on {data.dossier.item_count} posts · updated {new Date(data.dossier.generated_at).toLocaleDateString()}</p>
          </>
        ) : <p className="text-sm text-muted-foreground">{data?.error}</p>}
      </section>
      <h2 className="mt-10 font-mono text-xs uppercase tracking-wider text-muted-foreground">Posts on Xtrnd ({mine.length})</h2>
      <div className="mt-3 grid gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-2">
        {mine.map((i) => <TrendCard key={i.id} item={i} saved={ids.has(i.id)} onToggle={() => toggle(i.id)} />)}
      </div>
    </main>
  );
}
