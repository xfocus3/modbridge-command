"use strict";

const ACTIONS = {
  urgent: {
    label: "Remove now",
    tone: "High confidence",
    modAction: "remove",
    sla: "5 min",
  },
  review: {
    label: "Review with evidence",
    tone: "Needs mod check",
    modAction: "review",
    sla: "15 min",
  },
  watch: {
    label: "Watch thread",
    tone: "Low risk",
    modAction: "watch",
    sla: "1 hr",
  },
};

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function includesKeyword(text, keyword) {
  const escaped = String(keyword).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)${escaped}(\\s|$)`, "i").test(text);
}

function findRuleHits(item, rules) {
  const text = normalizeText(`${item.title} ${item.body} ${(item.reports || []).join(" ")}`);
  return rules
    .map((rule) => {
      const keywords = (rule.keywords || []).filter((keyword) => includesKeyword(text, keyword));
      return {
        id: rule.id,
        title: rule.title,
        severity: Number(rule.severity || 1),
        removalReason: rule.removalReason,
        keywords,
      };
    })
    .filter((rule) => rule.keywords.length > 0)
    .sort((a, b) => b.severity - a.severity || b.keywords.length - a.keywords.length);
}

function scoreItem(item, rules) {
  const ruleHits = findRuleHits(item, rules);
  const topSeverity = ruleHits[0] ? ruleHits[0].severity : 1;
  const reportPressure = Math.min((item.reports || []).length * 8, 28);
  const repeatPressure = Math.min(Number(item.authorRecentRemovals || 0) * 7, 24);
  const velocityPressure = Math.min(Number(item.threadVelocity || 0) / 2, 24);
  const agePressure = Number(item.ageMinutes || 0) <= 20 ? 10 : 4;
  const rulePressure = ruleHits.reduce((total, rule) => total + rule.severity * 6, 0);
  const severityBoost = topSeverity >= 5 ? 25 : topSeverity >= 4 ? 4 : 0;
  const score = Math.round(Math.min(100, reportPressure + repeatPressure + velocityPressure + agePressure + rulePressure + severityBoost));
  const confidence = Math.min(98, Math.round(52 + ruleHits.length * 11 + (item.reports || []).length * 5));

  return {
    score,
    confidence,
    ruleHits,
    primaryRule: ruleHits[0] || null,
    actionBand: score >= 76 || topSeverity >= 5 ? "urgent" : score >= 45 ? "review" : "watch",
  };
}

function buildEvidence(item, rules) {
  const scored = scoreItem(item, rules);
  const body = String(item.body || "");
  const snippets = scored.ruleHits.flatMap((rule) =>
    rule.keywords.map((keyword) => ({
      ruleId: rule.id,
      ruleTitle: rule.title,
      keyword,
      snippet: snippetAround(body, keyword),
    }))
  );

  return {
    itemId: item.id,
    primaryRule: scored.primaryRule,
    score: scored.score,
    confidence: scored.confidence,
    snippets,
    reportReasons: item.reports || [],
  };
}

function snippetAround(text, keyword) {
  const lowerText = String(text || "").toLowerCase();
  const lowerKeyword = String(keyword || "").toLowerCase();
  const index = lowerText.indexOf(lowerKeyword);
  if (index < 0) {
    return String(text || "").slice(0, 160);
  }
  const start = Math.max(0, index - 55);
  const end = Math.min(String(text).length, index + lowerKeyword.length + 65);
  return String(text).slice(start, end).trim();
}

function summarizeQueue(queue, rules) {
  const items = queue
    .map((item) => {
      const scored = scoreItem(item, rules);
      return {
        ...item,
        score: scored.score,
        confidence: scored.confidence,
        action: ACTIONS[scored.actionBand],
        actionBand: scored.actionBand,
        matchedRules: scored.ruleHits,
        evidence: buildEvidence(item, rules),
      };
    })
    .sort((a, b) => b.score - a.score || a.ageMinutes - b.ageMinutes);

  const urgentCount = items.filter((item) => item.actionBand === "urgent").length;
  const reviewCount = items.filter((item) => item.actionBand === "review").length;
  const watchCount = items.filter((item) => item.actionBand === "watch").length;
  const minutesSaved = items.reduce((total, item) => total + (item.matchedRules.length ? 9 : 4), 0);
  const averageConfidence = items.length
    ? Math.round(items.reduce((total, item) => total + item.confidence, 0) / items.length)
    : 0;

  return {
    generatedAt: new Date().toISOString(),
    metrics: {
      totalItems: items.length,
      urgentCount,
      reviewCount,
      watchCount,
      minutesSaved,
      averageConfidence,
      activeSubreddits: Array.from(new Set(items.map((item) => item.subreddit))).length,
    },
    rules,
    items,
  };
}

function buildActionDraft(item, rules) {
  const scored = scoreItem(item, rules);
  const action = ACTIONS[scored.actionBand];
  const primaryRule = scored.primaryRule || {
    id: "manual",
    title: "Manual review",
    removalReason: "A moderator should review this item before acting.",
  };
  const evidence = buildEvidence(item, rules);
  const needsHumanApproval = true;

  return {
    itemId: item.id,
    action,
    needsHumanApproval,
    confidence: scored.confidence,
    modNote: `[ModBridge] ${action.label}: ${primaryRule.title}. Confidence ${scored.confidence}%.`,
    removalReason: primaryRule.removalReason,
    userMessage: `${primaryRule.removalReason} If you believe this was a mistake, reply to modmail with context and a moderator will review it.`,
    auditChecklist: [
      "Verify the highlighted text matches the rule before applying a mod action.",
      "Check recent author history only for relevant community moderation context.",
      "Use the prepared removal reason as a draft, not an automatic enforcement decision.",
    ],
    evidence,
  };
}

function buildImpactModel(summary) {
  const total = summary.metrics.totalItems || 1;
  const manualMinutes = total * 12;
  const modBridgeMinutes = Math.max(8, total * 3 + summary.metrics.urgentCount * 2);
  const saved = Math.max(0, manualMinutes - modBridgeMinutes);

  return {
    manualMinutes,
    modBridgeMinutes,
    saved,
    savedPercent: Math.round((saved / manualMinutes) * 100),
    basis: "Estimated from rule matching, report clustering, and prepared action drafts.",
  };
}

module.exports = {
  ACTIONS,
  normalizeText,
  findRuleHits,
  scoreItem,
  summarizeQueue,
  buildActionDraft,
  buildImpactModel,
};
