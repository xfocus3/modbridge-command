# ModBridge Command

ModBridge Command is a Devvit Web moderation app for Reddit mod teams. It turns reported posts and comments into an auditable queue with rule evidence, risk scoring, prepared removal text, and a moderator approval checklist.

The app is built for the Reddit Mod Tools and Migrated Apps Hackathon, New Mod Tool category. It focuses on a common moderator pain point: moving from raw reports to consistent, explainable actions without auto-enforcing anything before a human moderator approves the decision.

## What it does

- Clusters reported posts and comments by community, report reasons, author history, and thread velocity.
- Maps each item to community rules using transparent keyword evidence.
- Scores urgency and confidence so moderators can review the riskiest items first.
- Drafts mod notes, removal reasons, and user messages without automatically applying them.
- Provides Devvit hooks for reports, mod actions, menu entrypoints, Redis-backed state, and a scheduled queue refresh.
- Ships a local demo server and tests so judges can run it without Reddit credentials.

## Devvit fit

This package uses the current Devvit Web structure:

- `devvit.json` defines the post webview, Node server entry, moderator-scoped Reddit API permission, Redis permission, menu item, report triggers, and scheduled refresh task.
- `public/` contains the HTML/CSS/JS webview shown inside Reddit.
- `src/server/` contains the moderation engine and API routes for Devvit server endpoints.
- `src/local/server.js` runs the same API locally for judging and demo recording.

Devvit publication still requires a Reddit Developer Platform login. That credential is intentionally not included in this package.

## Run locally

```bash
npm test
npm start
```

Open `http://127.0.0.1:4173` after `npm start`.

## Devvit workflow

```bash
npm install
npx devvit login
npx devvit playtest
npx devvit upload
```

Final upload and playtest require the project owner to authenticate with Reddit Developer Platform and choose a test subreddit where they have moderator permissions.

## Safety model

ModBridge Command is deliberately moderator-in-the-loop:

- It prepares evidence packets and drafts.
- It marks every action as requiring human approval.
- It avoids hidden network calls and external services.
- It does not perform automatic removals from the local demo.

## Demo scenario

The bundled sample queue includes civility, spam, spoiler, and personal-information reports across several communities. The privacy item should rise to the top with an urgent action because it matches the highest-severity rule and includes multiple report signals.

## Files for Devpost

- `submission/devpost_submission.md`: ready-to-paste project copy.
- `submission/demo_video_script.md`: under-three-minute video outline.
- `docs/architecture.md`: Devvit architecture and data flow.
- `assets/`: generated screenshots from local visual QA.

## Verification

The package was checked with:

```bash
npm test
python3 /home/xfocus/.codex/skills/designexpert/scripts/audit_palette.py public
```

Browser screenshots were captured at desktop and mobile widths against the local demo server.
