import { describe, expect, it } from "vitest";
import { isSafePluginUrl, parseVerdict, signPayload } from "@/lib/phase5-rules";

describe("Skeptic verdicts", () => {
  it("reads a disputed verdict", () => {
    expect(parseVerdict('{"verdict":"disputed","confidence":0.8,"rationale":"x"}').verdict).toBe("disputed");
  });
  it("falls back to unverified on garbage", () => {
    expect(parseVerdict("no idea").verdict).toBe("unverified");
  });
});

describe("Plugins are webhook-only to public https addresses", () => {
  it("allows public https", () => expect(isSafePluginUrl("https://hooks.example.com/x")).toBe(true));
  it("rejects http and private hosts", () => {
    expect(isSafePluginUrl("http://example.com")).toBe(false);
    expect(isSafePluginUrl("https://127.0.0.1/x")).toBe(false);
    expect(isSafePluginUrl("https://192.168.1.4/x")).toBe(false);
  });
  it("signs bodies with HMAC-SHA256", async () => {
    expect(await signPayload("key", "The quick brown fox jumps over the lazy dog"))
      .toBe("f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
  });
});
