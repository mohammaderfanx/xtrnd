// Browser-safe Phase 5 rules shared by server code and tests.
export type Verdict = "verified" | "disputed" | "unverified";

/** Parse the Skeptic's JSON reply; anything malformed falls back to 'unverified'. */
export function parseVerdict(raw: string): { verdict: Verdict; confidence: number; rationale: string } {
  try {
    const m = /\{[\s\S]*\}/.exec(raw);
    const j = JSON.parse(m ? m[0] : raw) as { verdict?: string; confidence?: number; rationale?: string };
    const verdict: Verdict = j.verdict === "verified" || j.verdict === "disputed" ? j.verdict : "unverified";
    const confidence = Math.min(1, Math.max(0, Number(j.confidence) || 0));
    return { verdict, confidence, rationale: String(j.rationale ?? "").slice(0, 500) };
  } catch {
    return { verdict: "unverified", confidence: 0, rationale: "The check could not be completed." };
  }
}

/** HMAC-SHA256 hex signature plugins use to verify a delivery came from Xtrnd. */
export async function signPayload(secret: string, body: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const isSafePluginUrl = (u: string) => {
  try {
    const url = new URL(u);
    if (url.protocol !== "https:") return false;
    const h = url.hostname;
    return !(h === "localhost" || /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.endsWith(".internal"));
  } catch { return false; }
};
