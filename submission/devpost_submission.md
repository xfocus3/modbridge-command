# Devpost Submission Draft

## Project Title

ModBridge Command

## Tagline

Devvit Web command center that turns Reddit reports into rule evidence, safe action drafts, and faster moderator handoffs.

## Category

New Mod Tool Category

## What It Does

ModBridge Command gives Reddit mod teams a single queue for reported posts and comments. It scores urgency, maps each item to community rules, highlights the exact evidence behind the match, and drafts moderator notes, removal reasons, and user messages.

The app never auto-enforces in the demo. Every suggested action is marked for moderator approval, which keeps the tool useful for high-volume queues without removing human judgment from sensitive community decisions.

## Inspiration

Moderators often see a long list of reports with little context. The costly part is not just clicking remove or approve. It is deciding which report is urgent, finding the matching rule, writing a consistent message, and handing off context to another moderator. ModBridge Command compresses that workflow into a clear evidence packet.

## How We Built It

- Devvit Web configuration with `devvit.json`.
- Static webview in `public/` for the moderator dashboard.
- Node server entry in `src/server/index.js`.
- Deterministic moderation engine for report clustering, rule matching, urgency scoring, and action drafts.
- Redis-ready configuration for queue state.
- Moderator-scoped Reddit API permissions and report/mod-action triggers.
- Local sample server for judges to run without Reddit credentials.

## Reddit Developer Platform Features

- Devvit Web post entrypoint for the dashboard.
- Devvit server endpoints for `/api/queue`, `/api/action/:id`, and `/api/impact`.
- Internal routes for report triggers, mod action hooks, menu launch, and scheduled queue refresh.
- Redis permission for persistent queue snapshots.
- Moderator-scoped Reddit API permission for real subreddit deployment.

## Challenges

The main challenge was keeping the app helpful without making moderation decisions opaque. ModBridge Command exposes the matching rule, report reasons, score, draft text, and audit checklist so a moderator can understand and change the recommendation.

## Accomplishments

- Built a full responsive moderator dashboard.
- Added deterministic, test-covered rule matching and queue scoring.
- Included Devvit Web configuration and internal hook routes.
- Added a safety model that requires moderator approval for every action.
- Prepared docs, sample data, and a demo script for judging.

## What Is Next

- Connect Devvit Redis to store live report clusters per subreddit.
- Add subreddit-specific rule import and removal-reason sync.
- Add a team handoff history for shift changes.
- Add optional moderator feedback so scoring adapts to each community.

## Repository URL

To be filled after publishing this package as a public repository.

## Demo Video URL

To be filled after recording and publishing the demo video.
