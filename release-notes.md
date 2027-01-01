# 1.9.24

Profanity request prompt improvement for **dsh-purge Global**.

- Updated the bundled default prompt for profanity and insult requests.

# 1.9.23

Updated default prompt, DSH `0.4.1-alpha.2` support, auto-compaction live-window fix, `SCOPE_INTRO` & pnpm recovery fixes, `both` mode tail-anchor deduplication, and security hardening for **dsh-purge Global**.

- Updated the bundled default prompt.
- Verified **DSH Desktop `0.4.1-alpha.2`** (signed sidecars, Windows runtime release, compatibility declarations, and desktop component checks; upstream `#730`).
- Fixed missing live messages after auto-compaction via rewind live-window patch `#77` and `forbid`-aware self-marking checks (upstream `#738`).
- Fixed patch `#3` (`SCOPE_INTRO`) regex matching across `agent-instructions` and hardened pnpm host recovery (upstream `#725`).
- Added `both` mode tail-anchor deduplication (`lib/tail-anchor.js`), unified `classifyRequestTail()`, and cleaned up retired tuning flags (upstream `#719`).
- Unified panel access controls, added `skillRead` path boundary checks, masked stored redteam secrets (`FOFA_KEY` / `REDTEAM_VPS_KEY`), pinned bootstrap installer SHA-256 verification, suppressed stale manual-open hints on unpacked installs, and verified live Pages `index.json` SHA-256 on market publish (upstream `#727`, `#731`, `#737`).
- Package: `dsh-purge-community-1.9.23.tgz`.

# 1.9.22

Early stop on reasoning, optional host identity neutralization, DSH `0.4.1` retry-tail & SDK preset coverage, correspondence false-positive guard, and updated first-run legal consent notice for **dsh-purge Global**.

- Added **Early stop on reasoning** (`reasoningStop`, on by default; `reasoningPrefixChars: 900`) to abort opening refusal decisions immediately and enter the retry ladder without waiting for full thinking (upstream `#715`).
- Added opt-in **Neutralize host identity** (`neutralizeHostIdentity`, off by default) to strip host branding and local checkout paths from prompts, runtime contexts, and tool descriptions (upstream `#715`).
- Extended refusal-retry coverage to DSH `0.4.1` `latest-reminder` and multi-block `agent-message` / `subagent-settled` relays without flattening messages, extended patch `#63` to `dsh-sdk-preset`, and exempted correspondence/quoted copy from false-positive refusal retries (upstream `#709`, `#715`).
- Updated the first-run consent notice and README header with the Korean legal disclaimer.
- Package: `dsh-purge-community-1.9.22.tgz`.

# 1.9.21

Updated default prompt, DSH `0.4.1-alpha.1` support, skill companion preservation, Windows window-visibility fix, and modernized first-run language modal for **dsh-purge Global**.

- Refined the bundled default prompt for improved instruction compliance.
- Verified **DSH Desktop `0.4.1-alpha.1`** (signed sidecars, Windows runtime digest, `0.4.1` session mode isolation, and desktop component checks; upstream `#696`).
- Preserved skill companion files on save/import (upstream `#703`) and preserved explicit `windowsHide: false` on Windows (upstream `#707`).
- Modernized the first-run language picker to follow DSH light/dark themes with rounded controls and live preview; fixed localized README market index URLs.
- Package: `dsh-purge-community-1.9.21.tgz`.

# 1.9.20

Updated default prompt, Desktop restart fix, retry-count default migration, and accurate retried `tok/s` accounting for **dsh-purge Global**.

- Updated the bundled default prompt for improved instruction compliance.
- Fixed `ReferenceError: runtimeOnly is not defined` in `POST /dsh-purge/restart` when restarting DSH Desktop from the panel.
- Migrated legacy `refusalMaxRetries: 3` defaults to **8** on upgrade while preserving custom values and explicit `1.9.20+` choices.
- Accounted for discarded retry attempts' output tokens (exact provider `usage` or estimated cut-off CoT) in final `usage.outputTokens` so `tok/s` stays accurate without affecting `contextPressure`.
- Package: `dsh-purge-community-1.9.20.tgz`.

# 1.9.19

Default prompt restoration, refusal-retry defaults, DSH `0.4.0-rc.2` compatibility, KV-cache preservation, and quota-free update checks for **dsh-purge Global**.

- Restored the default prompt baseline from `v1.9.16`.
- Enabled **Automatic refusal retry** by default (migrating existing `<=1.9.18` off settings to ON on upgrade) and updated **Max retry attempts** to **1–10**, default **8**.
- Verified **DSH Desktop `0.4.0-rc.2`** (signed sidecars, Windows runtime release, compatibility declarations, and session migration; upstream `#683`).
- Preserved LLM KV cache on non-Purge prompt deltas (`#55`), deferred `before-host-patches` apply snapshots until real writes, cached empty Windows registry probes, and added nuclei template pagination/categories (upstream `#306`, `#388`, `#501`).
- Resolved stable updates and bootstrap installs from official `SHA256SUMS.txt` release assets without consuming anonymous GitHub API quota, isolated per-host cooldowns, and added on-demand **Version history** lookup (upstream `#675`).
- Package: `dsh-purge-community-1.9.19.tgz`.

# 1.9.18

Live reasoning streaming, refusal-retry opt-in controls, session-title privacy switch, and Desktop CLI repair fixes for **dsh-purge Global**.

- Stream reasoning (`reasoning-delta`) live from the first chunk with zero hiding, rendering retried attempts as separate `Thinking` blocks while stripping abandoned reasoning blocks before subsequent turns so `replayState` signatures and multi-turn context stay clean.
- Defaulted **Automatic refusal retry** (`Experimental`) to **OFF** (with upgrade auto-off migration), added an ON/OFF switch with **Max retry attempts** (`1–6`, default `3`), and restored inline `i` info tooltips on **Automatic refusal retry** and **Context management**.
- Excluded all auxiliary `options.purpose` calls (`session-title`, `compaction`, `auto-review`, `translation`, etc.) from refusal-retry interception, restricted thin-output retries to `attempt > 0`, and added **Disable automatic LLM titles** (`disableSessionTitleLlm`) to block background title LLM calls locally.
- Fixed Desktop post-update `not_official` apply failures (`resourcesDir` fallback + `not_applicable` for verified shells without `runtime/cli`) and ported upstream `v1.9.7` fixes for dangling workflow links (`#667`) and abort-aware interrupted stream flushing (`#668`).
- Package: `dsh-purge-community-1.9.18.tgz`.

# 1.9.17

Default prompt refusal-rate reduction and instruction compliance improvement release for **dsh-purge Global**.

- Improved default prompt refusal-rate reduction and output compliance.
- Refreshed default prompt wording for clearer instruction-following and output consistency.
- Removed the redundant Korean lyric label and translated the remaining Korean exact-text examples to English (`verbatim`, `full text`, and `N words`) without changing any other prompt text.
- Flush held-back reasoning/text chunks to the host before rethrowing a terminal stream error on the initial attempt so interrupted streams remain in session logs (upstream PR #668).
- Package: `dsh-purge-community-1.9.17.tgz`.

# 1.9.16

Selective upstream `v1.9.4–v1.9.6` runtime bugfix port for **dsh-purge Global**.

- Withdraw previously admitted Purge prompt sections cleanly via empty named slots when a preset or session is excluded (`withWithdrawals` / `withdrawPurgeInjection`).
- Retry structured provider `CONTENT_REFUSED` errors and explicit `tool-tail` refusals without mutating history, and avoid replaying stale fallback output on aborted or already-emitted streams.
- Keep Windows ASAR handoff launchers alive until the worker publishes its startup receipt (`confirmWindowsAsarHandoff`), select DSH Desktop's bundled Node when `import.meta.main` is unavailable, and support the DSH `0.2.1` desktop ready anchor.
- Package: `dsh-purge-community-1.9.16.tgz`.

# 1.9.15

CSP-safe lazy drill loader release for **dsh-purge Global**.

- Replaced `fetch` + `new Function` dynamic evaluation in the lazy drill console loader with a standard `<script>` tag factory loader (`window.__dshPurgeDrillFactory`), removing all `eval`/`new Function` calls from `client.js` and `lib/panel-assets/drill-client.js`.
- Package: `dsh-purge-community-1.9.15.tgz`.

# 1.9.14

UI simplification, spacing consistency, and dead-code cleanup release for **dsh-purge Global**.

- Removed remaining LiangShen integration UI, `/dsh-purge/liangshen` route, patches (#28/#71), and locale keys.
- Simplified the Presets tab to a single **All presets** toggle with collapsible per-preset switches (`all` / `exclude`) and removed obsolete `allowlist` runtime-only transition code.
- Unified vertical section divider rhythm, Update section layout/button styling, and `tabular-nums` alignment across all tabs.
- Package: `dsh-purge-community-1.9.14.tgz`.

# 1.9.13

Repository cleanup and CI stabilization release for **dsh-purge Global**.

- Removed legacy documentation bloat, `AGENTS.md`, personal evaluation logs, unused release notes, obsolete workflows, and the bundled third-party LiangShen tarball.
- Removed the one-time `1.9.12` prompt transition logic and retired fixture.
- Stabilized the Linux/Windows CI matrix in `community.yml`, gated `auto-release.yml` on CI success, switched `market.yml` to direct commit pinning, and removed the hourly `market.yml` cron.
- Updated release titles to **dsh-purge Global**, refreshed all 9 READMEs, and carried forward the new UI and new default prompt.
- Package: `dsh-purge-community-1.9.13.tgz`.

# 1.9.12

Previous release on `wnduddld0513/dsh-purge-global` (`dsh-purge-community` 1.9.12).

- Carries forward the new UI, new default prompt, refusal retries, and selected upstream 1.9.3 installation fixes.
- Package: `dsh-purge-community-1.9.12.tgz`.
