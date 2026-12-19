---
name: wrongturn-quality-audit
description: Audit a WrongTurn diff for regressions, architecture violations, missing tests and unsupported evidence when asked for a repository quality audit.
---

# WrongTurn quality audit

Stay read-only unless explicitly asked to fix findings. Normal test and build outputs are allowed. Do not install packages, format files, edit evidence, stage changes or publish anything during the audit.

1. Read AGENTS.md, relevant nested instructions, package scripts and the documentation for the changed behavior. Inspect `git status --short --branch`, `git diff` and `git diff --cached`. Inspect relevant untracked files separately. For a branch review include the requested base-to-HEAD diff from the merge base. Report unavailable refs and empty scopes.
2. List affected modules and trace each changed behavior to its callers and assertions. For engine changes check the graph contract, physical versus signed routes, seeds and independent repair replay. For UI changes check accessibility, worker boundaries and stale results. For CI changes compare scripts, permissions, triggers and artifact paths to the actual configuration.
3. Inspect commands before executing. Use `npm run check` for implementation or tooling changes and `npm run test:e2e` for browser or delivery changes where available. Run targeted tests for affected edge cases. For documentation check links and claims. Use actionlint for workflows if available. Continue independent checks after failures. A stopped command chain leaves later steps unverified.
4. Check whether tests would catch each plausible regression. Identify missing negative cases, unsupported claims and checks that require a hosted runner. Recheck Git status without reverting anything.
5. Report actionable findings first by severity with file and line, trigger, impact, suggested correction and regression check. State when no findings were identified. Summarize scope and list commands with **passed**, **failed**, **skipped** (out of scope or not reached) or **blocked** (missing prerequisite). Include reasons, observed counts and remaining uncertainty. Never infer a pass, fabricate evidence or equate local success with a remote run.
