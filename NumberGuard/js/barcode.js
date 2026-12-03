/**
 * barcode.js
 * Implements standard GS1 check-digit validation for EAN-13 (13 digits)
 * and UPC-A (12 digits), with on-demand calculation breakdown.
 */

(function (global) {
  const SAMPLES = {
    "EAN-13": {
      valid: "4006381333931",
      validAlt: "5901234123457",
      invalid: "4006381333938"
    },
    "UPC-A": {
      valid: "036000291452",
      validAlt: "012345678905",
      invalid: "036000291459"
    }
  };

  /**
   * Validates raw input for EAN-13 or UPC-A and returns a structured result.
   */
  function validateBarcode(rawInput, format) {
    const trimmed = String(rawInput || "").trim();
    const expectedLength = format === "UPC-A" ? 12 : 13;

    if (!trimmed) {
      return {
        inputError: true,
        message: "Please enter a " + format + " barcode number before validating."
      };
    }

    if (/[a-zA-Z]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Letters are not allowed in " + format + " barcodes. Enter digits (0–9) only."
      };
    }

    if (/[^0-9]/.test(trimmed)) {
      return {
        inputError: true,
        message: "Spaces and special characters are not allowed. Enter exactly " + expectedLength + " digits (0–9)."
      };
    }

    if (trimmed.length !== expectedLength) {
      return {
        inputError: true,
        message:
          format +
          " requires exactly " +
          expectedLength +
          " digits, but you entered " +
          trimmed.length +
          " digit" +
          (trimmed.length === 1 ? "" : "s") +
          "."
      };
    }

    const digits = trimmed.split("").map(Number);
    const payloadLength = expectedLength - 1;
    const steps = [];
    let sum = 0;

    // EAN-13 weights: 1, 3, 1, 3... | UPC-A weights: 3, 1, 3, 1...
    for (let i = 0; i < payloadLength; i++) {
      const weight =
        format === "EAN-13"
          ? i % 2 === 0 ? 1 : 3
          : i % 2 === 0 ? 3 : 1;
      const product = digits[i] * weight;
      sum += product;
      steps.push({
        position: i + 1,
        digit: digits[i],
        weight,
        product
      });
    }

    const remainder = sum % 10;
    const expectedCheckDigit = (10 - remainder) % 10;
    const actualCheckDigit = digits[expectedLength - 1];
    const isValid = expectedCheckDigit === actualCheckDigit;

    return {
      inputError: false,
      format,
      number: trimmed,
      digits,
      steps,
      sum,
      remainder,
      expectedCheckDigit,
      actualCheckDigit,
      isValid
    };
  }

  /**
   * Generates a random valid EAN-13 or UPC-A barcode string.
   */
  function generateValidBarcode(format) {
    const payloadLen = format === "UPC-A" ? 11 : 12;
    let payload = "";
    for (let i = 0; i < payloadLen; i++) {
      payload += Math.floor(Math.random() * 10);
    }

    let sum = 0;
    for (let i = 0; i < payloadLen; i++) {
      const weight =
        format === "EAN-13"
          ? i % 2 === 0 ? 1 : 3
          : i % 2 === 0 ? 3 : 1;
      sum += Number(payload[i]) * weight;
    }

    const checkDigit = (10 - (sum % 10)) % 10;
    return payload + String(checkDigit);
  }

  function renderBarcodeResult(container, result) {
    const { escapeHTML } = global.NumberGuardStorage;

    if (result.inputError) {
      container.innerHTML =
        '<div class="result-box result-error">' +
        '<div class="result-header"><span class="status-badge badge-error">Input Error</span></div>' +
        '<p class="result-summary">' + escapeHTML(result.message) + "</p>" +
        "</div>";
      return;
    }

    const statusClass = result.isValid ? "result-valid" : "result-invalid";
    const badgeClass = result.isValid ? "badge-valid" : "badge-invalid";
    const statusText = result.isValid ? "Valid " + result.format : "Invalid " + result.format;

    const tilesHtml = result.digits
      .map((digit, index) => {
        const isLast = index === result.digits.length - 1;
        let tileClass = "digit-tile";
        if (isLast) {
          tileClass += result.isValid ? " is-check" : " is-check-bad";
        }
        const label = isLast ? "CHK" : "d" + (index + 1);
        return (
          '<span class="' + tileClass + '">' +
          "<strong>" + digit + "</strong>" +
          "<small>" + label + "</small>" +
          "</span>"
        );
      })
      .join("");

    const rowsHtml = result.steps
      .map(
        (step) =>
          "<tr>" +
          "<td>#" + step.position + "</td>" +
          "<td><strong>" + step.digit + "</strong></td>" +
          "<td>&times; " + step.weight + "</td>" +
          "<td>" + step.product + "</td>" +
          "</tr>"
      )
      .join("");

    const calcPanelId = "barcodeCalcPanel";
    const summaryLine = result.isValid
      ? "The supplied check digit (" + result.actualCheckDigit + ") matches the calculated check digit (" + result.expectedCheckDigit + ")."
      : "Check digit mismatch: supplied <strong>" + result.actualCheckDigit + "</strong>, but expected <strong>" + result.expectedCheckDigit + "</strong>.";

    // Always start collapsed; user expands manually via "View Calculation"
    container.innerHTML =
      '<div class="result-box ' + statusClass + '">' +
      '<div class="result-header">' +
      '<span class="status-badge ' + badgeClass + '">' + escapeHTML(statusText) + "</span>" +
      '<span class="mono-input">' + escapeHTML(result.number) + "</span>" +
      "</div>" +
      '<p class="result-summary">' + summaryLine + "</p>" +
      '<div class="digit-tiles">' + tilesHtml + "</div>" +
      '<div class="result-meta-grid">' +
      "<span><strong>Weighted Sum:</strong> " + result.sum + "</span>" +
      "<span><strong>Expected Check Digit:</strong> " + result.expectedCheckDigit + "</span>" +
      "<span><strong>Supplied Check Digit:</strong> " + result.actualCheckDigit + "</span>" +
      "</div>" +
      '<button type="button" class="calc-toggle-btn" id="barcodeCalcToggle" aria-expanded="false" aria-controls="' + calcPanelId + '">' +
      "View Calculation" +
      "</button>" +
      '<div class="calc-panel" id="' + calcPanelId + '" hidden>' +
      '<table class="calc-table">' +
      "<thead><tr><th>Position</th><th>Digit</th><th>Weight</th><th>Product</th></tr></thead>" +
      "<tbody>" + rowsHtml + "</tbody>" +
      "</table>" +
      '<div class="calc-formula-summary">' +
      "1. Weighted Sum of payload digits = " + result.sum + "<br>" +
      "2. Remainder (Sum mod 10) = " + result.sum + " mod 10 = " + result.remainder + "<br>" +
      "3. Expected Check Digit = (10 - " + result.remainder + ") mod 10 = <strong>" + result.expectedCheckDigit + "</strong>" +
      "</div>" +
      "</div>" +
      "</div>";

    const toggleBtn = document.getElementById("barcodeCalcToggle");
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

  function initBarcodeValidator(onRecorded) {
    let activeFormat = "EAN-13";
    const formatBtns = document.querySelectorAll("[data-barcode-type]");
    const formatLabel = document.getElementById("barcodeFormatLabel");
    const digitCounter = document.getElementById("barcodeDigitCounter");
    const input = document.getElementById("barcodeInput");
    const form = document.getElementById("barcodeForm");
    const feedback = document.getElementById("barcodeFeedback");
    const resetBtn = document.getElementById("barcodeResetBtn");
    const validBtn = document.getElementById("barcodeSampleValid");
    const validAltBtn = document.getElementById("barcodeSampleValidAlt");
    const invalidBtn = document.getElementById("barcodeSampleInvalid");

    function updateCounter() {
      const targetLen = activeFormat === "UPC-A" ? 12 : 13;
      const len = input.value.trim().length;
      if (digitCounter) {
        digitCounter.textContent = len + " / " + targetLen + " digits";
      }
    }

    function updateFormatUI(newFormat) {
      activeFormat = newFormat;
      formatBtns.forEach((btn) => {
        const match = btn.getAttribute("data-barcode-type") === activeFormat;
        btn.classList.toggle("active", match);
        btn.setAttribute("aria-selected", String(match));
      });
      if (formatLabel) formatLabel.textContent = activeFormat;
      if (input) {
        input.placeholder = "e.g. " + SAMPLES[activeFormat].valid;
      }
      updateCounter();
    }

    formatBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        updateFormatUI(btn.getAttribute("data-barcode-type"));
        feedback.innerHTML = "";
      });
    });

    input.addEventListener("input", updateCounter);

    function runValidation() {
      const result = validateBarcode(input.value, activeFormat);
      renderBarcodeResult(feedback, result);

      if (!result.inputError) {
        global.NumberGuardStorage.recordValidation({
          category: "Barcode (" + activeFormat + ")",
          algorithm: activeFormat,
          recordType: "validation",
          displayValue: result.number,
          isValid: result.isValid,
          isCard: false
        });
        if (typeof onRecorded === "function") onRecorded();
      }
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      runValidation();
    });

    validBtn.addEventListener("click", function () {
      input.value = SAMPLES[activeFormat].valid;
      updateCounter();
      runValidation();
    });

    validAltBtn.addEventListener("click", function () {
      input.value = SAMPLES[activeFormat].validAlt;
      updateCounter();
      runValidation();
    });

    invalidBtn.addEventListener("click", function () {
      input.value = SAMPLES[activeFormat].invalid;
      updateCounter();
      runValidation();
    });

    resetBtn.addEventListener("click", function () {
      input.value = "";
      feedback.innerHTML = "";
      updateCounter();
      input.focus();
    });

    updateCounter();
  }

  global.NumberGuardBarcode = {
    validateBarcode,
    generateValidBarcode,
    initBarcodeValidator
  };
})(window);
