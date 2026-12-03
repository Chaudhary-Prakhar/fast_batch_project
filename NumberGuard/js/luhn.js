/**
 * luhn.js
 * Implements Luhn (Mod-10) checksum validation plus card-network profile rules
 * for Visa, Mastercard, and American Express.
 * Card numbers are NEVER stored in LocalStorage or transmitted externally.
 */

(function (global) {
  const CARD_NETWORKS = {
    visa: {
      id: "visa",
      name: "Visa",
      lengths: [13, 16, 19],
      prefixDesc: "Starts with 4",
      summary: "Visa numbers start with 4, use 13, 16, or 19 digits, and end with a Luhn Mod-10 check digit.",
      placeholder: "e.g. 4111 1111 1111 1111",
      checkPrefix: function (digitsOnly) {
        return digitsOnly.startsWith("4");
      },
      samples: [
        { label: "Valid 16-digit Test", value: "4111111111111111" },
        { label: "Valid 13-digit Test", value: "4000000000006" },
        { label: "Invalid Checksum Test", value: "4111111111111112" }
      ]
    },
    mastercard: {
      id: "mastercard",
      name: "Mastercard",
      lengths: [16],
      prefixDesc: "Starts with 51–55 or 2221–2720",
      summary: "Mastercard numbers are 16 digits long, start with 51–55 or 2221–2720, and use the shared Luhn Mod-10 check digit.",
      placeholder: "e.g. 5500 0000 0000 0004",
      checkPrefix: function (digitsOnly) {
        const two = Number(digitsOnly.slice(0, 2));
        const four = Number(digitsOnly.slice(0, 4));
        return (two >= 51 && two <= 55) || (digitsOnly.length >= 4 && four >= 2221 && four <= 2720);
      },
      samples: [
        { label: "Valid 55xx Test", value: "5500000000000004" },
        { label: "Valid 2221xx Test", value: "2221000000000009" },
        { label: "Invalid Checksum Test", value: "5500000000000009" }
      ]
    },
    amex: {
      id: "amex",
      name: "American Express",
      lengths: [15],
      prefixDesc: "Starts with 34 or 37",
      summary: "American Express numbers are 15 digits long, begin with 34 or 37, and share the standard Luhn Mod-10 checksum.",
      placeholder: "e.g. 3782 8224 6310 005",
      checkPrefix: function (digitsOnly) {
        return digitsOnly.startsWith("34") || digitsOnly.startsWith("37");
      },
      samples: [
        { label: "Valid 37xx Test", value: "378282246310005" },
        { label: "Valid 34xx Test", value: "340000000000009" },
        { label: "Invalid Checksum Test", value: "378282246310008" }
      ]
    }
  };

  function detectPossibleNetwork(digitsOnly) {
    if (CARD_NETWORKS.visa.checkPrefix(digitsOnly)) return "Visa";
    if (CARD_NETWORKS.mastercard.checkPrefix(digitsOnly)) return "Mastercard";
    if (CARD_NETWORKS.amex.checkPrefix(digitsOnly)) return "American Express";
    return null;
  }

  /**
   * Core Luhn (Mod-10) algorithm shared across card networks and Error Simulator.
   */
  function validateLuhn(rawInput) {
    const trimmed = String(rawInput || "").trim();

    if (!trimmed) {
      return {
        inputError: true,
        message: "Please enter a synthetic or test card number to check."
      };
    }

    if (/[a-zA-Z]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Letters are not allowed in card numbers. Enter digits (0–9) only."
      };
    }

    if (/[^0-9\s-]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Special characters are not allowed (only digits, spaces, or hyphens)."
      };
    }

    const digitsOnly = trimmed.replace(/[\s-]/g, "");

    if (digitsOnly.length < 13 || digitsOnly.length > 19) {
      return {
        inputError: true,
        message:
          "Card numbers must contain between 13 and 19 digits. You entered " +
          digitsOnly.length +
          " digit" +
          (digitsOnly.length === 1 ? "" : "s") +
          "."
      };
    }

    const digits = digitsOnly.split("").map(Number);
    const len = digits.length;
    const steps = new Array(len);
    let totalSum = 0;
    let payloadPartialSum = 0;

    for (let i = len - 1; i >= 0; i--) {
      const posFromRight = len - 1 - i;
      const isDoubled = posFromRight % 2 === 1;
      const digit = digits[i];
      const doubled = isDoubled ? digit * 2 : digit;
      const finalValue = isDoubled && doubled > 9 ? doubled - 9 : doubled;

      totalSum += finalValue;
      if (i < len - 1) {
        payloadPartialSum += finalValue;
      }

      steps[i] = {
        positionLeft: i + 1,
        posFromRight: posFromRight + 1,
        digit,
        isDoubled,
        doubled,
        finalValue,
        isCheckDigit: i === len - 1
      };
    }

    const expectedCheckDigit = (10 - (payloadPartialSum % 10)) % 10;
    const actualCheckDigit = digits[len - 1];
    const isValid = totalSum % 10 === 0;

    return {
      inputError: false,
      digitsOnly,
      digits,
      steps,
      totalSum,
      remainder: totalSum % 10,
      expectedCheckDigit,
      actualCheckDigit,
      isValid
    };
  }

  /**
   * Validates against a selected network profile (prefix, length, and Luhn).
   */
  function validateCardWithNetwork(rawInput, networkId) {
    const profile = CARD_NETWORKS[networkId] || CARD_NETWORKS.visa;
    const trimmed = String(rawInput || "").trim();

    if (!trimmed) {
      return {
        inputError: true,
        message: "Please enter a synthetic " + profile.name + " test number to validate."
      };
    }

    if (/[a-zA-Z]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Letters are not allowed. Enter numeric digits (0–9) with optional spaces or hyphens."
      };
    }

    if (/[^0-9\s-]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Unsupported special characters detected. Only digits, spaces, or hyphens are allowed."
      };
    }

    const digitsOnly = trimmed.replace(/[\s-]/g, "");
    const lengthOk = profile.lengths.includes(digitsOnly.length);
    const prefixOk = profile.checkPrefix(digitsOnly);
    const guessedNetwork = detectPossibleNetwork(digitsOnly);

    // If digits are >= 2, run Luhn math so user can still inspect the calculation if desired
    const luhnResult = digitsOnly.length >= 2 ? validateLuhnCoreDigits(digitsOnly) : null;
    const luhnOk = luhnResult ? luhnResult.isValid : false;
    const overallValid = lengthOk && prefixOk && luhnOk;

    return {
      inputError: false,
      profile,
      digitsOnly,
      length: digitsOnly.length,
      lengthOk,
      prefixOk,
      guessedNetwork,
      luhnOk,
      luhnResult,
      isValid: overallValid
    };
  }

  function validateLuhnCoreDigits(digitsOnly) {
    const digits = digitsOnly.split("").map(Number);
    const len = digits.length;
    const steps = new Array(len);
    let totalSum = 0;
    let payloadPartialSum = 0;

    for (let i = len - 1; i >= 0; i--) {
      const posFromRight = len - 1 - i;
      const isDoubled = posFromRight % 2 === 1;
      const digit = digits[i];
      const doubled = isDoubled ? digit * 2 : digit;
      const finalValue = isDoubled && doubled > 9 ? doubled - 9 : doubled;

      totalSum += finalValue;
      if (i < len - 1) payloadPartialSum += finalValue;

      steps[i] = {
        positionLeft: i + 1,
        digit,
        isDoubled,
        doubled,
        finalValue,
        isCheckDigit: i === len - 1
      };
    }

    const expectedCheckDigit = (10 - (payloadPartialSum % 10)) % 10;
    return {
      digits,
      steps,
      totalSum,
      remainder: totalSum % 10,
      expectedCheckDigit,
      actualCheckDigit: digits[len - 1],
      isValid: totalSum % 10 === 0
    };
  }

  /**
   * Generates a random 16-digit Luhn-valid synthetic test number (used by Error Simulator).
   */
  function generateValidLuhn16() {
    let payload = "4000";
    for (let i = 0; i < 11; i++) {
      payload += Math.floor(Math.random() * 10);
    }

    let sum = 0;
    for (let i = payload.length - 1; i >= 0; i--) {
      const distFromPayloadRight = payload.length - 1 - i;
      const shouldDouble = distFromPayloadRight % 2 === 0;
      let val = Number(payload[i]);
      if (shouldDouble) {
        val *= 2;
        if (val > 9) val -= 9;
      }
      sum += val;
    }

    const checkDigit = (10 - (sum % 10)) % 10;
    return payload + String(checkDigit);
  }

  function renderCardResult(container, result) {
    const { escapeHTML } = global.NumberGuardStorage;

    if (result.inputError) {
      container.innerHTML =
        '<div class="result-box result-error">' +
        '<div class="result-header"><span class="status-badge badge-error">Input Error</span></div>' +
        '<p class="result-summary">' + escapeHTML(result.message) + "</p>" +
        "</div>";
      return;
    }

    const { profile, length, lengthOk, prefixOk, guessedNetwork, luhnOk, luhnResult, isValid } = result;
    const statusClass = isValid ? "result-valid" : "result-invalid";
    const badgeClass = isValid ? "badge-valid" : "badge-invalid";
    const statusText = isValid ? "Valid " + profile.name + " Format" : "Invalid " + profile.name + " Format";

    const lenRuleText = "Length (" + length + " digits, expected " + profile.lengths.join(" or ") + ")";
    const prefixRuleText = "Prefix (" + profile.prefixDesc + ")";
    const luhnRuleText = "Luhn Checksum (" + (luhnOk ? "Passed" : "Failed") + ")";

    const failures = [];
    if (!lengthOk) failures.push("expected " + profile.lengths.join(" or ") + " digits for " + profile.name + " (got " + length + ")");
    if (!prefixOk) {
      let hint = "prefix does not match " + profile.name + " (" + profile.prefixDesc + ")";
      if (guessedNetwork) hint += " — prefix matches " + guessedNetwork;
      failures.push(hint);
    }
    if (!luhnOk && luhnResult) {
      failures.push(
        "Luhn check digit mismatch (supplied " +
          luhnResult.actualCheckDigit +
          ", expected " +
          luhnResult.expectedCheckDigit +
          ")"
      );
    }

    const summaryText = isValid
      ? "Matches " + profile.name + " length, prefix, and Luhn Mod-10 checksum. Format check only — does not verify an active card or funds."
      : "Validation failed: " + failures.join("; ") + ".";

    const tilesHtml = luhnResult
      ? luhnResult.digits
          .map((digit, idx) => {
            const isLast = idx === luhnResult.digits.length - 1;
            let cls = "digit-tile";
            if (isLast) cls += luhnOk ? " is-check" : " is-check-bad";
            const tag = isLast ? "CHK" : luhnResult.steps[idx].isDoubled ? "&times;2" : "&times;1";
            return (
              '<span class="' + cls + '">' +
              "<strong>" + digit + "</strong>" +
              "<small>" + tag + "</small>" +
              "</span>"
            );
          })
          .join("")
      : "";

    const rowsHtml = luhnResult
      ? luhnResult.steps
          .map((s) => {
            const ruleText = s.isCheckDigit ? "Check digit (&times;1)" : s.isDoubled ? "Double (&times;2)" : "Keep (&times;1)";
            const doubledNote =
              s.isDoubled && s.doubled > 9
                ? s.doubled + " &rarr; " + s.doubled + " - 9 = <strong>" + s.finalValue + "</strong>"
                : "<strong>" + s.finalValue + "</strong>";
            return (
              "<tr>" +
              "<td>#" + s.positionLeft + "</td>" +
              "<td><strong>" + s.digit + "</strong></td>" +
              "<td>" + ruleText + "</td>" +
              "<td>" + doubledNote + "</td>" +
              "</tr>"
            );
          })
          .join("")
      : "";

    const calcPanelId = "luhnCalcPanel";

    container.innerHTML =
      '<div class="result-box ' + statusClass + '">' +
      '<div class="result-header">' +
      '<span class="status-badge ' + badgeClass + '">' + escapeHTML(statusText) + "</span>" +
      '<span>Privacy: Number not stored</span>' +
      "</div>" +
      '<p class="result-summary">' + escapeHTML(summaryText) + "</p>" +
      '<div class="layer-checks-row">' +
      '<span class="layer-pill ' + (lengthOk ? "layer-pass" : "layer-fail") + '">' + (lengthOk ? "&#10003; " : "&#10007; ") + escapeHTML(lenRuleText) + "</span>" +
      '<span class="layer-pill ' + (prefixOk ? "layer-pass" : "layer-fail") + '">' + (prefixOk ? "&#10003; " : "&#10007; ") + escapeHTML(prefixRuleText) + "</span>" +
      '<span class="layer-pill ' + (luhnOk ? "layer-pass" : "layer-fail") + '">' + (luhnOk ? "&#10003; " : "&#10007; ") + escapeHTML(luhnRuleText) + "</span>" +
      "</div>" +
      '<div class="digit-tiles">' + tilesHtml + "</div>" +
      (luhnResult
        ? '<button type="button" class="calc-toggle-btn" id="luhnCalcToggle" aria-expanded="false" aria-controls="' + calcPanelId + '">View Calculation</button>' +
          '<div class="calc-panel" id="' + calcPanelId + '" hidden>' +
          '<table class="calc-table">' +
          "<thead><tr><th>Position</th><th>Digit</th><th>Luhn Rule (Right-to-Left)</th><th>Adjusted Value</th></tr></thead>" +
          "<tbody>" + rowsHtml + "</tbody>" +
          "</table>" +
          '<div class="calc-formula-summary">' +
          "Total Luhn Sum = " + luhnResult.totalSum + "<br>" +
          "Modulo 10 Check = " + luhnResult.totalSum + " mod 10 = " + luhnResult.remainder +
          (luhnOk ? " (Passed: equals 0)" : " (Failed: expected 0; check digit should be " + luhnResult.expectedCheckDigit + ")") +
          "</div>" +
          "</div>"
        : "") +
      "</div>";

    const toggleBtn = document.getElementById("luhnCalcToggle");
    const panel = document.getElementById(calcPanelId);
    if (toggleBtn && panel) {
      toggleBtn.addEventListener("click", function () {
        const isHidden = panel.hasAttribute("hidden");
        if (isHidden) {
          panel.removeAttribute("hidden");
          toggleBtn.textContent = "Hide Calculation";
          toggleBtn.setAttribute("aria-expanded", "true");
        } else {
          panel.setAttribute("hidden", "");
          toggleBtn.textContent = "View Calculation";
          toggleBtn.setAttribute("aria-expanded", "false");
        }
      });
    }
  }

  function initCardValidator(onRecorded) {
    let activeNetwork = "visa";
    const networkBtns = document.querySelectorAll("[data-card-network]");
    const explainer = document.getElementById("cardNetworkExplainer");
    const sampleBar = document.getElementById("cardSampleBar");
    const digitCounter = document.getElementById("cardDigitCounter");
    const form = document.getElementById("cardForm");
    const input = document.getElementById("cardInput");
    const feedback = document.getElementById("cardFeedback");
    const resetBtn = document.getElementById("cardResetBtn");

    function updateCounter() {
      const digitsLen = input.value.replace(/[\s-]/g, "").length;
      if (digitCounter) {
        digitCounter.textContent = digitsLen + " digit" + (digitsLen === 1 ? "" : "s");
      }
    }

    function formatCardDisplay(raw) {
      const clean = raw.replace(/\s+/g, "");
      if (activeNetwork === "amex" && clean.length === 15) {
        return clean.slice(0, 4) + " " + clean.slice(4, 10) + " " + clean.slice(10);
      }
      return clean.replace(/(.{4})/g, "$1 ").trim();
    }

    function renderNetworkUI() {
      const profile = CARD_NETWORKS[activeNetwork];
      networkBtns.forEach((btn) => {
        const match = btn.getAttribute("data-card-network") === activeNetwork;
        btn.classList.toggle("active", match);
        btn.setAttribute("aria-checked", String(match));
      });

      explainer.innerHTML = "<strong>" + profile.name + " Profile:</strong> " + profile.summary;
      input.placeholder = profile.placeholder;

      sampleBar.innerHTML =
        '<span class="sample-label">' + profile.name + " test samples:</span>" +
        profile.samples
          .map(
            (s) =>
              '<button type="button" class="chip-btn" data-network-sample="' + s.value + '">' +
              global.NumberGuardStorage.escapeHTML(s.label) +
              "</button>"
          )
          .join("");

      sampleBar.querySelectorAll("[data-network-sample]").forEach((btn) => {
        btn.addEventListener("click", function () {
          input.value = formatCardDisplay(btn.getAttribute("data-network-sample"));
          updateCounter();
          runValidation();
        });
      });
    }

    networkBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        activeNetwork = btn.getAttribute("data-card-network");
        feedback.innerHTML = "";
        renderNetworkUI();
      });
    });

    input.addEventListener("input", updateCounter);

    function runValidation() {
      const result = validateCardWithNetwork(input.value, activeNetwork);
      renderCardResult(feedback, result);

      if (!result.inputError) {
        global.NumberGuardStorage.recordValidation({
          category: "Card (" + result.profile.name + ")",
          algorithm: result.profile.name,
          recordType: "validation",
          displayValue: "",
          isValid: result.isValid,
          isCard: true
        });
        if (typeof onRecorded === "function") onRecorded();
      }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      runValidation();
    });

    resetBtn.addEventListener("click", function () {
      input.value = "";
      feedback.innerHTML = "";
      updateCounter();
      input.focus();
    });

    renderNetworkUI();
    updateCounter();
  }

  global.NumberGuardLuhn = {
    CARD_NETWORKS,
    validateLuhn,
    validateCardWithNetwork,
    generateValidLuhn16,
    initCardValidator
  };
})(window);
