# 小程序 AI 开发模式接入 Implementation Plan

> **For the implementing agent:** Use the `executing-plans` skill to implement this plan task-by-task.

**Goal:** Add a safe WeChat mini-program AI SKILL that answers booking queries and hands users into the existing pages for confirmation.

**Architecture:** One independent agent subpackage exposes five read-only/atomic handoff APIs. Existing cloud APIs remain the only business data source; no AI-facing write endpoint is added.

**Tech Stack:** Native WeChat mini program, `wx.modelContext`, `wx.cloud.callFunction`, Node test runner.

---

### Task 1: Declare the agent subpackage and skill

**Files:**
- Modify: `miniprogram/app.json`
- Create: `miniprogram/agent/AGENTS.md`
- Create: `miniprogram/agent/teamBooking/SKILL.md`
- Create: `miniprogram/agent/teamBooking/mcp.json`
- Create: `miniprogram/agent/teamBooking/index.js`

**Step 1:** Add an independent `agent` subpackage and an `agent.skills` entry pointing to `agent/teamBooking`.

**Step 2:** Define exactly five APIs: `searchTeams`, `getMyReservation`, `prepareCreateTeam`, `prepareJoinTeam`, `prepareLeaveTeam`.

**Step 3:** Register each API with `wx.modelContext.createSkill("/agent/teamBooking")`.

**Step 4:** Run `npm run check`.

Expected: JSON and JavaScript validation passes.

### Task 2: Implement booking data helpers and read APIs

**Files:**
- Create: `miniprogram/agent/teamBooking/lib.js`
- Create: `miniprogram/agent/teamBooking/cloud.js`
- Create: `miniprogram/agent/teamBooking/apis/searchTeams.js`
- Create: `miniprogram/agent/teamBooking/apis/getMyReservation.js`

**Step 1:** Add China-time formatting, valid date/time parsing, team normalization and filtering helpers.

**Step 2:** Add a cloud-call adapter for the existing `tingfengApi`.

**Step 3:** Search only recruiting, non-expired teams and generate detail-page links.

**Step 4:** Return the current user's active reservation or a normal empty result.

### Task 3: Implement handoff APIs

**Files:**
- Create: `miniprogram/agent/teamBooking/apis/prepareCreateTeam.js`
- Create: `miniprogram/agent/teamBooking/apis/prepareJoinTeam.js`
- Create: `miniprogram/agent/teamBooking/apis/prepareLeaveTeam.js`

**Step 1:** Validate required date/time and return a handoff to `/pages/teams/index?intent=create...`.

**Step 2:** Verify a team exists and is recruiting before handing off to `/pages/detail/index?id=...`.

**Step 3:** Find the user's reservation before handing off to `/pages/reservation/index`.

**Step 4:** Every handoff must preserve the final confirmation in an existing UI button.

### Task 4: Support pre-filled create booking

**Files:**
- Modify: `miniprogram/pages/teams/index.js`
- Test: `tests/pages.test.js`

**Step 1:** Write a failing page test for `onLoad({ intent: "create", dateKey, time })`.

**Step 2:** After `onShow`, verify the create sheet opens with the requested date and time selected.

**Step 3:** Implement one-time intent consumption so returning to the page does not reopen the sheet.

**Step 4:** Run `npm test`.

Expected: all page tests pass.

### Task 5: Add atomic API tests

**Files:**
- Create: `tests/agent-booking.test.js`

**Step 1:** Test date/time filtering, empty results, full-team exclusion and China time formatting.

**Step 2:** Inject a fake cloud caller and test all five API response shapes.

**Step 3:** Assert no API directly performs a booking mutation.

**Step 4:** Run `npm test`.

### Task 6: Verify normal and AI builds

**Files:**
- Modify: `README.md`
- Modify: `docs/听风牌社小程序开发说明.md`

**Step 1:** Run `npm run verify`.

**Step 2:** Open the project in WeChat Developer Tools Nightly and switch to “小程序 AI 编译”.

**Step 3:** Check that all five APIs load without console errors.

**Step 4:** Test queries for available teams, my reservation, and create/join/leave page handoffs.

**Step 5:** Upload a new development version only after the existing `1.0.0` review is resolved or a new version number is chosen.

