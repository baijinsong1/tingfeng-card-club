# Project Instructions

## Project

听风牌社是一个原生微信小程序，包含主包页面、微信云开发后端和独立的 AI Skill 分包。

Key files:

- `config/business.json`: canonical business rules.
- `project.manifest.json`: app identity, release state and compliance status.
- `miniprogram/`: native mini program source.
- `cloudfunctions/tingfengApi/`: cloud function and transactional business rules.
- `miniprogram/agent/teamBooking/`: WeChat AI development-mode skill.
- `tests/`: Node tests for UI, cloud core and AI contracts.

## Required checks

Run `npm run verify` before committing or uploading.

Other checks:

- `npm run config:sync`: regenerate business-rule copies after editing `config/business.json`.
- `npm run verify:ai`: validate AI Skill declarations and registration.
- `npm run devtools:check`: verify Nightly login and skill compatibility.
- `npm run preflight`: run project, developer-tool and release-status checks together.
- `npm run release:status`: show the current release/compliance state.
- `npm run release:check`: gate a new development-version upload.
- `npm run publish:check`: gate formal publication.

## Engineering rules

- Never hardcode hours, booking lead time, team size or slot rules outside `config/business.json`.
- AI-facing APIs may query data or hand off to a page. They must not directly create, join, leave, confirm, start or end a booking.
- Keep the front end and cloud function rules covered by tests.
- Preserve local demo fallback behavior when cloud services are unavailable.
- Do not update `project.manifest.json` to claim a review, filing or certification passed unless the platform shows that state.
- Do not deploy cloud writes, upload a version or publish without an explicit user request.
- Add uncertain external-platform work as a blocker instead of guessing.

## Completion checklist

1. Relevant tests were added and pass.
2. `npm run verify` passes.
3. UI changes were checked in the simulator or explained as not checked.
4. Cloud changes were deployed and verified when needed.
5. Uploaded/package/source versions are unambiguous.
6. `project.manifest.json` reflects the actual platform status.

