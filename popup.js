// Main popup controller - single entry point for all data

import { initializeTabs } from "./sections/tabs.js";
import { loadSummary } from "./sections/summary.js";
import { loadHeaders } from "./sections/headers.js";
import { loadImages } from "./sections/images.js";
import { loadLinks } from "./sections/links.js";
import { loadSocial } from "./sections/social.js";
import { loadSchema } from "./sections/schema.js";
import { loadTools } from "./sections/tools.js";

// State
let pageData = null;

function getStatusClass(value) {
  if (value >= 80) return "card-good";
  if (value >= 60) return "card-warning";
  return "card-error";
}

function calculateSEOScore(data) {
  if (!data) return 0;

  let score = 100;

  // Deduct points for each issue
  const errorCount = data.issues.filter(i => i.severity === 'error').length;
  const warningCount = data.issues.filter(i => i.severity === 'warning').length;

  score -= errorCount * 15;
  score -= warningCount * 5;

  // Bonus points for good practices
  if (data.schema && data.schema.length > 0) score += 5;
  if (data.social && data.social.length >= 4) score += 5;
  if (data.summary.canonical) score += 3;
  if (data.summary.lang) score += 2;

  return Math.max(0, Math.min(100, score));
}

function updateMetrics(data) {
  const score = calculateSEOScore(data);
  const issues = data.issues || [];

  // Update score card
  const seoScoreElement = document.getElementById("seo-score");
  const seoScoreCard = seoScoreElement?.closest(".metric-card");
  if (seoScoreElement) {
    seoScoreElement.textContent = score;
  }
  if (seoScoreCard) {
    seoScoreCard.className = "metric-card " + getStatusClass(score);
  }

  // Update issues count
  const issuesCountElement = document.getElementById("issues-count");
  const issuesCard = issuesCountElement?.closest(".metric-card");
  if (issuesCountElement) {
    issuesCountElement.textContent = issues.length;
  }
  if (issuesCard) {
    issuesCard.className = "metric-card " + getStatusClass(100 - issues.length * 20);
  }

  // Update issues list
  const issuesElement = document.getElementById("issues-list");
  if (issuesElement) {
    if (issues.length > 0) {
      issuesElement.innerHTML = issues.map(issue => `
        <div class="issue-item ${issue.severity}">
          <span class="issue-icon">${issue.severity === "error" ? "!" : "?"}</span>
          <span class="issue-message">${issue.message}</span>
          <span class="issue-type">${issue.type}</span>
        </div>
      `).join("");
    } else {
      issuesElement.innerHTML = '<div class="no-issues">No issues found!</div>';
    }
  }
}

function updatePerformanceMetrics(perf) {
  const container = document.getElementById("performance-metrics");
  if (!container || !perf) return;

  const metrics = [
    { label: "Time to First Byte", value: perf.ttfb, unit: "ms" },
    { label: "First Paint", value: Math.round(perf.firstPaint), unit: "ms" },
    { label: "First Contentful Paint", value: Math.round(perf.firstContentfulPaint), unit: "ms" },
    { label: "DOM Interactive", value: perf.domInteractive, unit: "ms" },
    { label: "DOM Content Loaded", value: perf.domContentLoaded, unit: "ms" },
    { label: "Page Load Time", value: perf.loadTime, unit: "ms" },
    { label: "Resources Loaded", value: perf.resourceCount, unit: "" }
  ];

  container.innerHTML = `
    <h3 class="text-sm font-medium text-gray-900 mb-3">Performance</h3>
    <div class="grid grid-cols-2 gap-2 text-sm">
      ${metrics.map(m => `
        <div class="flex justify-between">
          <span class="text-gray-600">${m.label}</span>
          <span class="font-medium">${m.value}${m.unit}</span>
        </div>
      `).join("")}
    </div>
  `;
}

function showError(message) {
  const content = document.getElementById("tab-content");
  if (content) {
    content.innerHTML = `
      <div class="p-4 bg-red-50 text-red-700 rounded-lg">
        <p class="font-medium">Unable to analyze this page</p>
        <p class="text-sm mt-1">${message}</p>
        <p class="text-sm mt-2">This extension cannot analyze:</p>
        <ul class="text-sm list-disc ml-5 mt-1">
          <li>Chrome internal pages (chrome://)</li>
          <li>Chrome Web Store pages</li>
          <li>New tab pages</li>
        </ul>
      </div>
    `;
  }
}

async function loadPageData() {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ action: "getPageData" }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response?.error) {
        reject(new Error(response.error));
      } else {
        resolve(response);
      }
    });
  });
}

async function init() {
  initializeTabs();

  try {
    pageData = await loadPageData();

    if (!pageData) {
      showError("No data received from page");
      return;
    }

    // Load all sections with the unified data
    updateMetrics(pageData);
    loadSummary(pageData.summary);
    loadHeaders(pageData.headers);
    loadImages(pageData.images);
    loadLinks(pageData.links);
    loadSocial(pageData.social);
    loadSchema(pageData.schema);
    loadTools(pageData.summary.url);
    updatePerformanceMetrics(pageData.performance);

  } catch (error) {
    console.error("Error loading page data:", error);
    showError(error.message || "Unknown error occurred");
  }
}

document.addEventListener("DOMContentLoaded", init);
