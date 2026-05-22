# Architecture

ModBridge Command is split into three small layers so it can run in Devvit Web and in a local judge demo.

## Devvit configuration

`devvit.json` defines:

- `post.dir`: `public`, with `index.html` as the webview entrypoint.
- `server.entry`: `src/server/index.js`.
- `permissions.redis`: enabled for queue snapshots and moderator handoff state.
- `permissions.reddit.scope`: `moderator`, because the app prepares moderation actions.
- `menu.items`: an entry on posts, comments, and subreddits so moderators can open the command center.
- `triggers`: report and mod action hooks that can add fresh signals to the queue.
- `scheduler.tasks`: a 15-minute refresh cadence for report clustering.

## Runtime flow

1. Reddit report, menu, and scheduled events reach internal Devvit routes under `/internal/`.
2. The server stores or refreshes queue signals in Redis.
3. The webview calls `/api/queue`, `/api/action/:id`, and `/api/impact`.
4. The moderation engine scores items, maps rule evidence, and builds action drafts.
5. A moderator reviews the evidence, copies the prepared draft, and applies any official moderation action manually.

## Local demo flow

The local server uses the same route handler with bundled JSON fixtures:

- `data/sampleQueue.json`: reported content examples.
- `data/rules.json`: community rules and removal reasons.
- `src/server/moderationEngine.js`: deterministic scoring and evidence generation.

This makes the demo reproducible while keeping Reddit auth and subreddit data out of the repository.

## Scoring model

The score combines:

- report count,
- matched rule severity,
- recent author removals,
- thread velocity,
- report age.

The highest-severity personal-information rule forces urgent review. Lower-risk items stay in review or watch mode.

## Privacy and moderation safety

The app does not expose cookies, tokens, or session files. It does not auto-remove content in the demo. Prepared drafts include a checklist so moderators verify the rule match before taking action.
