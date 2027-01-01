# Codebase cleanup
- [x] Audit source imports, routes, tests and dependency requirements.
- [x] Remove unreachable UI files, unused hook, packages and uncalled helpers.
- [x] Verify build checks, 20 local regression tests, all page shells and keyboard/audio controls.
- [ ] Recheck live feed and four anonymous-access integration tests when Lovable Cloud stops returning HTTP 530.

# Phase 5
- [x] Webhook plugin marketplace (publish, install, signed delivery of agent picks, test, delivery log)
- [x] Skeptic agent auto-checks every agent-picked post; badges on cards
- [x] Creator dossiers (AI, cached 7 days)
- [x] Image reading for posts with images (runs in the 15-minute job); untested — no sample post has images yet
- [ ] Publish so scheduled runs use Phase 5 code (needs user go-ahead)
# Earlier
- [x] Verify actual Slack/Discord delivery; blocked by absence of a real destination webhook.

# Phase 6 — parity-preserving hardening
- [x] Consolidate shared queries, projections, filtering, and telemetry without changing contracts.
- [x] Remove independent query waterfalls and redundant per-item work.
- [ ] Web workers, list virtualization, Redis and new indexes deferred: not needed at current data size and would risk visible changes.
- [x] Verify regression tests, signed-in flows, rendering, and record benchmark limitations.
