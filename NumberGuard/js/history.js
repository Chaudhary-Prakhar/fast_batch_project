/**
 * history.js
 * Manages LocalStorage persistence for validation history, experiment logs,
 * user preferences, and theme selection. Never stores card numbers.
 */

(function (global) {
  const HISTORY_KEY = "numberguard_history_v1";
  const PREFS_KEY = "numberguard_prefs_v1";
  const THEME_KEY = "numberguard_theme_v1";
  const MAX_HISTORY_ITEMS = 100;

  const DEFAULT_PREFS = {
    rememberTab: true,
    recordExperiments: true,
    lastSection: "dashboard",
    sidebarCollapsed: false
  };

  function safeReadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function safeWriteJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (err) {
      // Ignore storage errors
    }
    const attr = typeof document !== "undefined" && document.documentElement
      ? document.documentElement.getAttribute("data-theme")
      : "light";
    return attr === "dark" ? "dark" : "light";
  }

  function setTheme(theme) {
    const normalized = theme === "dark" ? "dark" : "light";
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.setAttribute("data-theme", normalized);
    }
    try {
      localStorage.setItem(THEME_KEY, normalized);
    } catch (err) {
      // Ignore storage errors
    }
    return normalized;
  }

  function normalizeEntry(raw) {
    const recordType = raw.recordType === "experiment" || String(raw.category || "").indexOf("Simulator") !== -1
      ? "experiment"
      : "validation";

    let algorithm = raw.algorithm || "";
    if (!algorithm) {
      const cat = String(raw.category || "");
      if (cat.indexOf("EAN-13") !== -1) algorithm = "EAN-13";
      else if (cat.indexOf("UPC-A") !== -1) algorithm = "UPC-A";
      else if (cat.indexOf("Visa") !== -1) algorithm = "Visa";
      else if (cat.indexOf("Mastercard") !== -1) algorithm = "Mastercard";
      else if (cat.indexOf("American Express") !== -1) algorithm = "American Express";
      else if (cat.indexOf("Luhn") !== -1 || cat.indexOf("LUHN") !== -1) algorithm = "Luhn";
      else algorithm = cat || "Unknown";
    }

    return {
      id: raw.id || String(Date.now()),
      category: String(raw.category || algorithm),
      algorithm,
      recordType,
      value: String(raw.value || ""),
      isValid: Boolean(raw.isValid),
      timestamp: raw.timestamp || new Date().toISOString()
    };
  }

  function getHistory() {
    const list = safeReadJSON(HISTORY_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.map(normalizeEntry);
  }

  /**
   * Records a validation or experiment run.
   * For Card Validator or Luhn card entries, the card number is NEVER saved.
   */
  function recordValidation({
    category,
    algorithm,
    recordType = "validation",
    displayValue,
    isValid,
    isCard = false
  }) {
    const prefs = getPrefs();
    if (recordType === "experiment" && !prefs.recordExperiments) {
      return null;
    }

    const history = getHistory();
    const safeDisplay = isCard
      ? "Not stored (privacy protected)"
      : String(displayValue || "");

    const entry = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 7),
      category: String(category),
      algorithm: String(algorithm || category),
      recordType: recordType === "experiment" ? "experiment" : "validation",
      value: safeDisplay,
      isValid: Boolean(isValid),
      timestamp: new Date().toISOString()
    };

    history.unshift(entry);
    if (history.length > MAX_HISTORY_ITEMS) {
      history.length = MAX_HISTORY_ITEMS;
    }

    safeWriteJSON(HISTORY_KEY, history);
    return entry;
  }

  function clearHistory() {
    safeWriteJSON(HISTORY_KEY, []);
  }

  function getStats() {
    const history = getHistory();
    const total = history.length;
    const valid = history.filter((item) => item.isValid).length;
    const invalid = total - valid;
    const experiments = history.filter((item) => item.recordType === "experiment").length;
    const validations = total - experiments;

    const byAlgorithm = {};
    history.forEach((item) => {
      byAlgorithm[item.algorithm] = (byAlgorithm[item.algorithm] || 0) + 1;
    });

    return { total, valid, invalid, experiments, validations, byAlgorithm, history };
  }

  function getPrefs() {
    const saved = safeReadJSON(PREFS_KEY, {});
    return Object.assign({}, DEFAULT_PREFS, saved);
  }

  function updatePrefs(partial) {
    const merged = Object.assign({}, getPrefs(), partial);
    safeWriteJSON(PREFS_KEY, merged);
    return merged;
  }

  function formatTimestamp(isoString) {
    try {
      const date = new Date(isoString);
      return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    } catch (err) {
      return "";
    }
  }

  global.NumberGuardStorage = {
    escapeHTML,
    getTheme,
    setTheme,
    getHistory,
    recordValidation,
    clearHistory,
    getStats,
    getPrefs,
    updatePrefs,
    formatTimestamp
  };
})(window);
