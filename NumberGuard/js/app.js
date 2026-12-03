/**
 * app.js
 * Main application coordinator for NumberGuard:
 * - Day/Night theme synchronization
 * - Collapsible sidebar, expandable nav groups, and profile popover
 * - Single-page navigation across 6 sections
 * - Dashboard, Reports & Statistics (charts + filters + confirm clear), and Learn explorer
 */

(function (global) {
  const SECTION_META = {
    dashboard: "Dashboard",
    barcode: "Barcode Validator",
    card: "Card Validator",
    simulator: "Error Simulator",
    reports: "Reports & Statistics",
    learn: "Learn & Explore"
  };

  const SECTIONS = Object.keys(SECTION_META);

  function initThemeControls() {
    const desktopBtn = document.getElementById("desktopThemeToggle");
    const mobileBtn = document.getElementById("mobileThemeToggle");
    const popoverBtn = document.getElementById("popoverThemeBtn");
    const desktopLabel = document.getElementById("themeToggleLabel");
    const popoverLabel = document.getElementById("popoverThemeLabel");

    function syncThemeLabels(theme) {
      const isDark = theme === "dark";
      if (desktopLabel) desktopLabel.textContent = isDark ? "Day Mode" : "Night Mode";
      if (popoverLabel) popoverLabel.textContent = isDark ? "Light" : "Dark";
    }

    function toggleTheme() {
      const current = global.NumberGuardStorage.getTheme();
      const next = current === "dark" ? "light" : "dark";
      global.NumberGuardStorage.setTheme(next);
      syncThemeLabels(next);
    }

    syncThemeLabels(global.NumberGuardStorage.getTheme());

    if (desktopBtn) desktopBtn.addEventListener("click", toggleTheme);
    if (mobileBtn) mobileBtn.addEventListener("click", toggleTheme);
    if (popoverBtn) popoverBtn.addEventListener("click", toggleTheme);
  }

  function initSidebarGroupsAndProfile() {
    const appShell = document.getElementById("appShell");
    const collapseBtn = document.getElementById("sidebarCollapseBtn");
    const groupToggles = document.querySelectorAll(".nav-group-toggle");
    const profileTrigger = document.getElementById("profileTrigger");
    const profilePopover = document.getElementById("profilePopover");

    // Restore desktop sidebar collapse state
    const prefs = global.NumberGuardStorage.getPrefs();
    if (prefs.sidebarCollapsed && window.innerWidth > 900) {
      appShell.classList.add("sidebar-collapsed");
      collapseBtn.setAttribute("aria-expanded", "false");
    }

    collapseBtn.addEventListener("click", function () {
      const collapsed = appShell.classList.toggle("sidebar-collapsed");
      collapseBtn.setAttribute("aria-expanded", String(!collapsed));
      global.NumberGuardStorage.updatePrefs({ sidebarCollapsed: collapsed });
    });

    // Expandable / collapsible sidebar groups
    groupToggles.forEach((toggle) => {
      toggle.addEventListener("click", function () {
        const targetId = toggle.getAttribute("aria-controls");
        const list = document.getElementById(targetId);
        if (!list) return;
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        toggle.setAttribute("aria-expanded", String(!expanded));
        list.classList.toggle("collapsed", expanded);
      });
    });

    // Profile popover menu
    function closePopover() {
      profilePopover.setAttribute("hidden", "");
      profileTrigger.setAttribute("aria-expanded", "false");
    }

    profileTrigger.addEventListener("click", function (e) {
      e.stopPropagation();
      const isHidden = profilePopover.hasAttribute("hidden");
      if (isHidden) {
        profilePopover.removeAttribute("hidden");
        profileTrigger.setAttribute("aria-expanded", "true");
      } else {
        closePopover();
      }
    });

    document.addEventListener("click", function (e) {
      if (!profilePopover.hasAttribute("hidden") && !profilePopover.contains(e.target) && e.target !== profileTrigger) {
        closePopover();
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closePopover();
    });

    profilePopover.querySelectorAll("[data-navigate]").forEach((btn) => {
      btn.addEventListener("click", closePopover);
    });
  }

  function initNavigation() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebarBackdrop");
    const menuToggle = document.getElementById("menuToggle");
    const navButtons = document.querySelectorAll(".nav-item[data-section]");
    const quickNavButtons = document.querySelectorAll("[data-navigate]");
    const topbarTitle = document.getElementById("topbarPageTitle");

    function closeMobileMenu() {
      sidebar.classList.remove("open");
      backdrop.classList.remove("open");
      menuToggle.setAttribute("aria-expanded", "false");
    }

    function openMobileMenu() {
      sidebar.classList.add("open");
      backdrop.classList.add("open");
      menuToggle.setAttribute("aria-expanded", "true");
    }

    function navigateTo(sectionName) {
      if (!SECTIONS.includes(sectionName)) sectionName = "dashboard";

      document.querySelectorAll(".view-section").forEach((sec) => {
        sec.classList.toggle("active", sec.id === "section-" + sectionName);
      });

      navButtons.forEach((btn) => {
        const isMatch = btn.getAttribute("data-section") === sectionName;
        btn.classList.toggle("active", isMatch);
        if (isMatch) {
          // Ensure parent group is expanded if navigated externally
          const groupItems = btn.closest(".nav-group-items");
          const groupWrap = btn.closest(".nav-group");
          if (groupItems && groupItems.classList.contains("collapsed") && groupWrap) {
            groupItems.classList.remove("collapsed");
            const groupBtn = groupWrap.querySelector(".nav-group-toggle");
            if (groupBtn) groupBtn.setAttribute("aria-expanded", "true");
          }
        }
      });

      if (topbarTitle) {
        topbarTitle.textContent = SECTION_META[sectionName] || "Dashboard";
      }

      const prefs = global.NumberGuardStorage.getPrefs();
      if (prefs.rememberTab) {
        global.NumberGuardStorage.updatePrefs({ lastSection: sectionName });
      }

      closeMobileMenu();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    navButtons.forEach((btn) => {
      btn.addEventListener("click", function () {
        navigateTo(btn.getAttribute("data-section"));
      });
    });

    quickNavButtons.forEach((btn) => {
      btn.addEventListener("click", function (e) {
        if (btn.tagName === "A") e.preventDefault();
        navigateTo(btn.getAttribute("data-navigate"));
      });
    });

    menuToggle.addEventListener("click", function () {
      if (sidebar.classList.contains("open")) closeMobileMenu();
      else openMobileMenu();
    });

    backdrop.addEventListener("click", closeMobileMenu);

    const prefs = global.NumberGuardStorage.getPrefs();
    if (prefs.rememberTab && prefs.lastSection && SECTIONS.includes(prefs.lastSection)) {
      navigateTo(prefs.lastSection);
    }
  }

  function renderDonutChart(container, valid, invalid, total) {
    if (total === 0) {
      container.innerHTML = '<div class="empty-state" style="width:100%">Ratio chart will populate after your first validation or experiment.</div>';
      return;
    }

    const validPct = Math.round((valid / total) * 100);
    const invalidPct = 100 - validPct;
    const radius = 44;
    const circumference = 2 * Math.PI * radius;
    const validArc = (valid / total) * circumference;
    const invalidArc = circumference - validArc;

    container.innerHTML =
      '<svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="Valid versus Invalid ratio chart">' +
      '<circle class="donut-track" cx="60" cy="60" r="' + radius + '" fill="none" stroke-width="14"></circle>' +
      '<circle class="donut-invalid" cx="60" cy="60" r="' + radius + '" fill="none" stroke-width="14" stroke-dasharray="' + circumference + '" stroke-dashoffset="0" transform="rotate(-90 60 60)"></circle>' +
      '<circle class="donut-valid" cx="60" cy="60" r="' + radius + '" fill="none" stroke-width="14" stroke-dasharray="' + validArc.toFixed(2) + " " + invalidArc.toFixed(2) + '" transform="rotate(-90 60 60)"></circle>' +
      '<text class="donut-center-text" x="60" y="60">' + validPct + '%</text>' +
      "</svg>" +
      '<div class="donut-legend">' +
      '<div class="legend-row"><span class="legend-swatch swatch-valid"></span><span><strong>Valid:</strong> ' + valid + " (" + validPct + "%)</span></div>" +
      '<div class="legend-row"><span class="legend-swatch swatch-invalid"></span><span><strong>Invalid:</strong> ' + invalid + " (" + invalidPct + "%)</span></div>" +
      "</div>";
  }

  function applyHistoryFilters(history) {
    const algo = document.getElementById("filterAlgorithm").value;
    const result = document.getElementById("filterResult").value;
    const recType = document.getElementById("filterRecordType").value;
    const dateRange = document.getElementById("filterDateRange").value;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const sevenDaysAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    return history.filter((item) => {
      if (algo !== "all" && item.algorithm !== algo) return false;
      if (result === "valid" && !item.isValid) return false;
      if (result === "invalid" && item.isValid) return false;
      if (recType !== "all" && item.recordType !== recType) return false;

      if (dateRange !== "all") {
        const ts = new Date(item.timestamp).getTime();
        if (Number.isNaN(ts)) return false;
        if (dateRange === "today" && ts < startOfToday) return false;
        if (dateRange === "7days" && ts < sevenDaysAgo) return false;
      }

      return true;
    });
  }

  function refreshDashboardAndReports() {
    const { getStats, escapeHTML, formatTimestamp } = global.NumberGuardStorage;
    const stats = getStats();

    // Dashboard summary counts
    document.getElementById("dashTotalCount").textContent = stats.total;
    document.getElementById("dashValidCount").textContent = stats.valid;
    document.getElementById("dashInvalidCount").textContent = stats.invalid;
    document.getElementById("dashExperimentCount").textContent = stats.experiments;

    const dashRecentList = document.getElementById("dashRecentList");
    if (stats.history.length === 0) {
      dashRecentList.innerHTML =
        '<div class="empty-state">No validations or experiments recorded yet. Run a check in Barcode Validator, Card Validator, or Error Simulator.</div>';
    } else {
      dashRecentList.innerHTML = stats.history
        .slice(0, 5)
        .map((item) => {
          const badgeCls = item.isValid ? "badge-valid" : "badge-invalid";
          const statusLabel = item.isValid ? "Valid" : "Invalid";
          const typeBadge = item.recordType === "experiment"
            ? '<span class="status-badge badge-exp">Experiment</span>'
            : '<span class="status-badge badge-type">Validation</span>';
          return (
            '<div class="recent-item">' +
            '<div class="recent-item-left">' +
            typeBadge +
            '<span class="recent-cat">' + escapeHTML(item.algorithm) + "</span>" +
            '<span class="recent-val">' + escapeHTML(item.value) + "</span>" +
            "</div>" +
            '<div class="recent-item-left">' +
            '<span class="status-badge ' + badgeCls + '">' + statusLabel + "</span>" +
            '<span class="recent-time">' + escapeHTML(formatTimestamp(item.timestamp)) + "</span>" +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    }

    // Reports & Statistics cards
    document.getElementById("repTotalCount").textContent = stats.total;
    document.getElementById("repValidCount").textContent = stats.valid;
    document.getElementById("repInvalidCount").textContent = stats.invalid;
    document.getElementById("repExperimentCount").textContent = stats.experiments;

    const validPct = stats.total > 0 ? Math.round((stats.valid / stats.total) * 100) : 0;
    const invalidPct = stats.total > 0 ? Math.round((stats.invalid / stats.total) * 100) : 0;
    document.getElementById("repValidPct").textContent = validPct + "% pass rate";
    document.getElementById("repInvalidPct").textContent = invalidPct + "% failed checks";

    renderDonutChart(document.getElementById("repRatioChart"), stats.valid, stats.invalid, stats.total);

    const catContainer = document.getElementById("repCategoryBreakdown");
    const algorithms = Object.keys(stats.byAlgorithm);
    if (algorithms.length === 0) {
      catContainer.innerHTML = '<div class="empty-state">Algorithm breakdown will appear after your first check.</div>';
    } else {
      catContainer.innerHTML = algorithms
        .sort((a, b) => stats.byAlgorithm[b] - stats.byAlgorithm[a])
        .map((alg) => {
          const count = stats.byAlgorithm[alg];
          const widthPct = Math.round((count / stats.total) * 100);
          return (
            '<div class="cat-bar-row">' +
            '<div class="cat-bar-meta"><span>' + escapeHTML(alg) + "</span><span>" + count + " (" + widthPct + "%)</span></div>" +
            '<div class="cat-track"><div class="cat-fill" style="width:' + widthPct + '%"></div></div>' +
            "</div>"
          );
        })
        .join("");
    }

    // Filtered History Table
    const filtered = applyHistoryFilters(stats.history);
    const filteredLabel = document.getElementById("repFilteredCount");
    if (filteredLabel) {
      filteredLabel.textContent = filtered.length + " of " + stats.history.length + " shown";
    }

    const repHistoryContainer = document.getElementById("repHistoryContainer");
    if (stats.history.length === 0) {
      repHistoryContainer.innerHTML = '<div class="empty-state">Validation history is empty.</div>';
    } else if (filtered.length === 0) {
      repHistoryContainer.innerHTML = '<div class="empty-state">No records match the active filters. Try resetting filters.</div>';
    } else {
      const rows = filtered
        .map((item) => {
          const badgeCls = item.isValid ? "badge-valid" : "badge-invalid";
          const statusLabel = item.isValid ? "Valid" : "Invalid";
          const typeBadge = item.recordType === "experiment"
            ? '<span class="status-badge badge-exp">Experiment</span>'
            : '<span class="status-badge badge-type">Validation</span>';
          return (
            "<tr>" +
            "<td>" + escapeHTML(formatTimestamp(item.timestamp)) + "</td>" +
            "<td>" + typeBadge + "</td>" +
            "<td>" + escapeHTML(item.algorithm) + "</td>" +
            '<td class="mono-input">' + escapeHTML(item.value) + "</td>" +
            '<td><span class="status-badge ' + badgeCls + '">' + statusLabel + "</span></td>" +
            "</tr>"
          );
        })
        .join("");

      repHistoryContainer.innerHTML =
        '<div class="history-table-wrap">' +
        '<table class="history-table">' +
        "<thead><tr><th>Time</th><th>Type</th><th>Algorithm / Profile</th><th>Checked Value</th><th>Outcome</th></tr></thead>" +
        "<tbody>" + rows + "</tbody>" +
        "</table>" +
        "</div>";
    }
  }

  function initReportsAndPrefs() {
    const clearBtn = document.getElementById("clearHistoryBtn");
    const confirmBox = document.getElementById("clearConfirmBox");
    const confirmCancel = document.getElementById("confirmClearCancel");
    const confirmProceed = document.getElementById("confirmClearProceed");
    const rememberTabChk = document.getElementById("prefRememberTab");
    const recordExpChk = document.getElementById("prefRecordExperiments");

    const filterAlgo = document.getElementById("filterAlgorithm");
    const filterResult = document.getElementById("filterResult");
    const filterType = document.getElementById("filterRecordType");
    const filterDate = document.getElementById("filterDateRange");
    const filterReset = document.getElementById("filterResetBtn");

    const prefs = global.NumberGuardStorage.getPrefs();
    rememberTabChk.checked = Boolean(prefs.rememberTab);
    recordExpChk.checked = Boolean(prefs.recordExperiments);

    rememberTabChk.addEventListener("change", function () {
      global.NumberGuardStorage.updatePrefs({ rememberTab: rememberTabChk.checked });
    });

    recordExpChk.addEventListener("change", function () {
      global.NumberGuardStorage.updatePrefs({ recordExperiments: recordExpChk.checked });
    });

    clearBtn.addEventListener("click", function () {
      confirmBox.removeAttribute("hidden");
    });

    confirmCancel.addEventListener("click", function () {
      confirmBox.setAttribute("hidden", "");
    });

    confirmProceed.addEventListener("click", function () {
      global.NumberGuardStorage.clearHistory();
      confirmBox.setAttribute("hidden", "");
      refreshDashboardAndReports();
    });

    [filterAlgo, filterResult, filterType, filterDate].forEach((sel) => {
      sel.addEventListener("change", refreshDashboardAndReports);
    });

    filterReset.addEventListener("click", function () {
      filterAlgo.value = "all";
      filterResult.value = "all";
      filterType.value = "all";
      filterDate.value = "all";
      refreshDashboardAndReports();
    });
  }

  function initLearnPlayground() {
    const formatSelect = document.getElementById("learnFormatSelect");
    const container = document.getElementById("learnInteractiveArea");

    const LEARN_DEFAULTS = {
      "EAN-13": [4, 0, 0, 6, 3, 8, 1, 3, 3, 3, 9, 3, 1],
      "UPC-A": [0, 3, 6, 0, 0, 0, 2, 9, 1, 4, 5, 2],
      "LUHN": [4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    };

    let currentFormat = formatSelect.value;
    let digits = LEARN_DEFAULTS[currentFormat].slice();

    function evaluateInteractive() {
      if (currentFormat === "EAN-13" || currentFormat === "UPC-A") {
        const str = digits.join("");
        const res = global.NumberGuardBarcode.validateBarcode(str, currentFormat);
        const weights = res.steps.map((s) => "&times;" + s.weight).concat(["CHK"]);
        const products = res.steps.map((s) => s.product).concat([res.actualCheckDigit]);
        return {
          isValid: res.isValid,
          weights,
          products,
          sumText: "Data Sum = " + res.sum + " | Expected Check Digit = " + res.expectedCheckDigit + " | Current Check Digit = " + res.actualCheckDigit
        };
      }

      const str = digits.join("");
      const res = global.NumberGuardLuhn.validateLuhn(str);
      const weights = res.steps.map((s) => (s.isCheckDigit ? "CHK" : s.isDoubled ? "&times;2" : "&times;1"));
      const products = res.steps.map((s) => s.finalValue);
      return {
        isValid: res.isValid,
        weights,
        products,
        sumText: "Luhn Sum = " + res.totalSum + " (mod 10 = " + res.remainder + ") | Expected Check Digit = " + res.expectedCheckDigit
      };
    }

    function renderInteractive() {
      const info = evaluateInteractive();
      const boxesHtml = digits
        .map((d, idx) => {
          const isCheck = idx === digits.length - 1;
          return (
            '<div class="interactive-digit-box' + (isCheck ? " is-check-digit" : "") + '">' +
            '<span class="w-tag">' + info.weights[idx] + "</span>" +
            '<input type="text" inputmode="numeric" maxlength="1" value="' + d + '" data-learn-idx="' + idx + '" aria-label="Digit ' + (idx + 1) + '">' +
            '<span class="p-tag">' + info.products[idx] + "</span>" +
            "</div>"
          );
        })
        .join("");

      const statusBadge = info.isValid
        ? '<span class="status-badge badge-valid">Valid Checksum</span>'
        : '<span class="status-badge badge-invalid">Invalid (Mismatch)</span>';

      container.innerHTML =
        '<div class="interactive-digits-row">' + boxesHtml + "</div>" +
        '<div class="result-box ' + (info.isValid ? "result-valid" : "result-invalid") + '">' +
        '<div class="result-header">' +
        statusBadge +
        '<button type="button" class="btn btn-outline btn-sm" id="learnResetDigitsBtn">Reset Example</button>' +
        "</div>" +
        '<p class="result-summary"><strong>Live Math:</strong> ' + info.sumText + "</p>" +
        "</div>";

      container.querySelectorAll("input[data-learn-idx]").forEach((inp) => {
        inp.addEventListener("input", function () {
          const idx = Number(inp.getAttribute("data-learn-idx"));
          const cleaned = inp.value.replace(/[^0-9]/g, "");
          if (cleaned.length > 0) {
            digits[idx] = Number(cleaned[cleaned.length - 1]);
            renderInteractive();
            const nextInp = container.querySelector('input[data-learn-idx="' + idx + '"]');
            if (nextInp) nextInp.focus();
          } else {
            inp.value = String(digits[idx]);
          }
        });
      });

      const resetBtn = document.getElementById("learnResetDigitsBtn");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          digits = LEARN_DEFAULTS[currentFormat].slice();
          renderInteractive();
        });
      }
    }

    formatSelect.addEventListener("change", function () {
      currentFormat = formatSelect.value;
      digits = LEARN_DEFAULTS[currentFormat].slice();
      renderInteractive();
    });

    renderInteractive();
  }

  document.addEventListener("DOMContentLoaded", function () {
    initThemeControls();
    initSidebarGroupsAndProfile();
    initNavigation();
    initReportsAndPrefs();
    global.NumberGuardBarcode.initBarcodeValidator(refreshDashboardAndReports);
    global.NumberGuardLuhn.initCardValidator(refreshDashboardAndReports);
    global.NumberGuardSimulator.initErrorSimulator(refreshDashboardAndReports);
    initLearnPlayground();
    refreshDashboardAndReports();
  });
})(window);
