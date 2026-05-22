"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const {
  findRuleHits,
  scoreItem,
  summarizeQueue,
  buildActionDraft,
  buildImpactModel,
} = require("../src/server/moderationEngine");
const { handleRequest, loadSampleState } = require("../src/server");

const projectRoot = path.resolve(__dirname, "..");
const devvitConfig = JSON.parse(fs.readFileSync(path.join(projectRoot, "devvit.json"), "utf8"));
const state = loadSampleState();

async function main() {
  assert.strictEqual(devvitConfig.name, "modbridge");
  assert.ok(devvitConfig.$schema.includes("config-file.v1.json"));
  assert.ok(devvitConfig.post.entrypoints.default.entry.endsWith(".html"));
  assert.strictEqual(devvitConfig.server.entry, "src/server/index.js");
  assert.strictEqual(devvitConfig.permissions.redis, true);
  assert.strictEqual(devvitConfig.permissions.reddit.scope, "moderator");

  const privacyItem = state.queue.find((item) => item.id === "q-1036");
  const privacyHits = findRuleHits(privacyItem, state.rules);
  assert.ok(privacyHits.some((rule) => rule.id === "r5"));

  const scored = scoreItem(privacyItem, state.rules);
  assert.ok(scored.score >= 76, `expected urgent score, received ${scored.score}`);
  assert.strictEqual(scored.actionBand, "urgent");

  const summary = summarizeQueue(state.queue, state.rules);
  assert.strictEqual(summary.metrics.totalItems, state.queue.length);
  assert.ok(summary.metrics.urgentCount >= 1);
  assert.ok(summary.items[0].score >= summary.items[summary.items.length - 1].score);

  const draft = buildActionDraft(privacyItem, state.rules);
  assert.strictEqual(draft.needsHumanApproval, true);
  assert.ok(draft.modNote.includes("ModBridge"));
  assert.ok(draft.userMessage.length > 80);
  assert.ok(draft.auditChecklist.length >= 3);

  const impact = buildImpactModel(summary);
  assert.ok(impact.saved > 0);
  assert.ok(impact.savedPercent > 0);

  const queueResponse = await handleRequest("/api/queue");
  const queuePayload = JSON.parse(queueResponse.body);
  assert.strictEqual(queueResponse.statusCode, 200);
  assert.strictEqual(queuePayload.items.length, state.queue.length);

  const actionResponse = await handleRequest("/api/action/q-1036");
  assert.strictEqual(actionResponse.statusCode, 200);
  assert.strictEqual(JSON.parse(actionResponse.body).itemId, "q-1036");

  const missingResponse = await handleRequest("/api/action/missing");
  assert.strictEqual(missingResponse.statusCode, 404);

  console.log("All ModBridge Command checks passed.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
