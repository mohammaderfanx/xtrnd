# Phase 5
- [x] Webhook plugin marketplace (publish, install, signed delivery of agent picks, test, delivery log)
- [x] Skeptic agent auto-checks every agent-picked post; badges on cards
- [x] Creator dossiers (AI, cached 7 days)
- [x] Image reading for posts with images (runs in the 15-minute job); untested — no sample post has images yet
- [ ] Publish so scheduled runs use Phase 5 code (needs user go-ahead)
# Earlier
- [ ] Verify actual Slack/Discord delivery; blocked by absence of a real destination webhook.

# Phase 6 — parity-preserving hardening
- [ ] Consolidate shared queries, projections, filtering, and telemetry without changing contracts.
- [ ] Remove independent query waterfalls and redundant per-item work.
- [ ] Offload graph layout and verify unchanged positions and interaction.
- [ ] Verify regression tests, signed-in flows, rendering, and record benchmark limitations.
