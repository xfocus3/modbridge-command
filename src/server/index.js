"use strict";

const fs = require("fs");
const path = require("path");
const {
  summarizeQueue,
  buildActionDraft,
  buildImpactModel,
} = require("./moderationEngine");

const projectRoot = path.resolve(__dirname, "../..");
const sampleQueuePath = path.join(projectRoot, "data", "sampleQueue.json");
const rulesPath = path.join(projectRoot, "data", "rules.json");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function loadSampleState() {
  return {
    queue: readJson(sampleQueuePath),
    rules: readJson(rulesPath),
  };
}

function jsonResponse(payload, statusCode = 200) {
  return {
    statusCode,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
    body: JSON.stringify(payload, null, 2),
  };
}

function getRequestPath(request) {
  if (typeof request === "string") {
    return request;
  }
  if (request && request.url) {
    try {
      return new URL(request.url, "http://localhost").pathname;
    } catch (_error) {
      return request.url;
    }
  }
  return "/";
}

async function handleRequest(request, state = loadSampleState()) {
  const requestPath = getRequestPath(request);
  const summary = summarizeQueue(state.queue, state.rules);

  if (requestPath === "/api/queue") {
    return jsonResponse(summary);
  }

  if (requestPath === "/api/impact") {
    return jsonResponse(buildImpactModel(summary));
  }

  if (requestPath.startsWith("/api/action/")) {
    const itemId = decodeURIComponent(requestPath.split("/").pop());
    const item = state.queue.find((entry) => entry.id === itemId);
    if (!item) {
      return jsonResponse({ error: "Unknown moderation queue item", itemId }, 404);
    }
    return jsonResponse(buildActionDraft(item, state.rules));
  }

  if (requestPath.startsWith("/internal/")) {
    return jsonResponse({
      ok: true,
      route: requestPath,
      message: "Internal Devvit hook accepted. ModBridge stores signals for moderator-approved review.",
      queueSnapshot: {
        totalItems: summary.metrics.totalItems,
        urgentCount: summary.metrics.urgentCount,
        averageConfidence: summary.metrics.averageConfidence,
      },
    });
  }

  return jsonResponse({ error: "Not found", requestPath }, 404);
}

module.exports = {
  handleRequest,
  loadSampleState,
};
