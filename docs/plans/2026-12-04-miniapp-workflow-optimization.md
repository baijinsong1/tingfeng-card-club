# 批量小程序开发工作流优化 Implementation Plan

> **For the implementing agent:** Use the `executing-plans` skill to implement this plan task-by-task.

**Goal:** Turn the project into a repeatable mini-program delivery workflow with one business-rule source, AI contract checks, environment checks, release gates, and project status tracking.

**Architecture:** A root manifest records project and release state. A canonical business JSON generates client and cloud rule modules. Node scripts validate configuration, AI skills, local WeChat tooling, and release readiness; CI runs the same checks.

**Tech Stack:** Node.js built-ins, npm scripts, GitHub Actions, native WeChat mini program.

---

### Task 1: Add canonical project metadata

**Files:**
- Create: `project.manifest.json`
- Create: `config/business.json`
- Create: `scripts/sync-business-config.js`
- Create: `miniprogram/config/business.generated.js`
- Create: `cloudfunctions/tingfengApi/business.generated.js`

**Step 1:** Record app ID, cloud environment, cloud function, current reviewed version, source version, filing state and AI feature state.

**Step 2:** Move business rules into `config/business.json`.

**Step 3:** Generate matching client and cloud modules with `npm run config:sync`.

**Step 4:** Make the client config and cloud validator consume generated rules.

**Step 5:** Add `npm run config:check` and verify generated files are current.

### Task 2: Add AI contract validation

**Files:**
- Create: `scripts/verify-ai-skill.js`
- Modify: `package.json`

**Step 1:** Validate the independent agent subpackage and skill declarations.

**Step 2:** Validate each `SKILL.md`, `mcp.json`, instruction file size and API schema.

**Step 3:** Ensure every declared API is registered exactly once.

**Step 4:** Reject direct write actions in AI-facing API implementations.

**Step 5:** Add `npm run verify:ai`.

### Task 3: Add WeChat environment preflight

**Files:**
- Create: `scripts/check-devtools.js`
- Modify: `package.json`

**Step 1:** Call `wechatide check_wechatide_status` and discover the installed skill version.

**Step 2:** Require a valid login and compatible skill version.

**Step 3:** Report the installed developer tools version from the local application.

**Step 4:** Add `npm run devtools:check`.

### Task 4: Add release readiness gates

**Files:**
- Create: `scripts/release-check.js`
- Modify: `package.json`
- Modify: `project.manifest.json`

**Step 1:** For `status`, print project, review, filing, AI and working-tree state.

**Step 2:** For `upload`, require a clean tree, bumped package version and current generated config.

**Step 3:** For `publish`, additionally require approved code review and approved filing status.

**Step 4:** Add `npm run release:status` and `npm run release:check`.

### Task 5: Add reusable guidance and templates

**Files:**
- Create: `AGENTS.md`
- Create: `docs/批量小程序开发工作流.md`
- Create: `docs/templates/功能需求.md`
- Create: `docs/templates/上线检查单.md`
- Create: `.github/workflows/verify.yml`

**Step 1:** Document the seven-stage workflow and exact commands.

**Step 2:** Add feature-brief and launch-checklist templates.

**Step 3:** Add root agent instructions with project map and stop conditions.

**Step 4:** Add CI running config, static, unit, AI contract and project checks.

### Task 6: Verify integration

**Files:**
- Modify: `README.md`
- Modify: `package.json`

**Step 1:** Set the unuploaded source version to `1.1.0` while retaining reviewed version `1.0.0` in the manifest.

**Step 2:** Run `npm run config:check`.

**Step 3:** Run `npm run verify:ai`.

**Step 4:** Run `npm run verify`.

**Step 5:** Run `npm run devtools:check` and `npm run release:status`.

**Step 6:** Confirm the release gate blocks publishing while code review or filing is pending.

