/**
 * simulator.js
 * Interactive Typing Error Simulator supporting:
 * 1. Single Digit Change
 * 2. Swap Two Digits
 * 3. Multiple Digit Changes
 * Across EAN-13, UPC-A, and Luhn (16-digit) with step-by-step math comparison.
 */

(function (global) {
  function getFormatHelper(algo) {
    if (algo === "EAN-13") {
      return {
        label: "EAN-13",
        historyAlgorithm: "EAN-13",
        generate: () => global.NumberGuardBarcode.generateValidBarcode("EAN-13"),
        validate: (val) => global.NumberGuardBarcode.validateBarcode(val, "EAN-13")
      };
    }
    if (algo === "UPC-A") {
      return {
        label: "UPC-A",
        historyAlgorithm: "UPC-A",
        generate: () => global.NumberGuardBarcode.generateValidBarcode("UPC-A"),
        validate: (val) => global.NumberGuardBarcode.validateBarcode(val, "UPC-A")
      };
    }
    return {
      label: "Luhn",
      historyAlgorithm: "Luhn",
      generate: () => global.NumberGuardLuhn.generateValidLuhn16(),
      validate: (val) => global.NumberGuardLuhn.validateLuhn(val)
    };
  }

  function getDigitPositions(str) {
    const positions = [];
    for (let i = 0; i < str.length; i++) {
      if (/\d/.test(str[i])) positions.push(i);
    }
    return positions;
  }

  function replaceDigitsAt(str, updates) {
    const chars = str.split("");
    updates.forEach(({ charIndex, newDigit }) => {
      chars[charIndex] = String(newDigit);
    });
    return chars.join("");
  }

  function swapDigitsAt(str, charIdxA, charIdxB) {
    const chars = str.split("");
    const tmp = chars[charIdxA];
    chars[charIdxA] = chars[charIdxB];
    chars[charIdxB] = tmp;
    return chars.join("");
  }

  function buildMathSummary(algo, origRes, modRes) {
    if (algo === "LUHN") {
      return (
        "<strong>Step-by-Step Mathematical Comparison (Luhn Mod-10):</strong><br>" +
        "1. Original Luhn Sum = " + origRes.totalSum + " &rarr; " + origRes.totalSum + " mod 10 = " + origRes.remainder +
        " (" + (origRes.isValid ? "Valid" : "Invalid") + ")<br>" +
        "2. Modified Luhn Sum = " + modRes.totalSum + " &rarr; " + modRes.totalSum + " mod 10 = " + modRes.remainder +
        " (" + (modRes.isValid ? "Valid" : "Invalid") + ")<br>" +
        "3. Difference = " + (modRes.totalSum - origRes.totalSum) +
        (modRes.remainder === origRes.remainder
          ? " (Same remainder mod 10 &rarr; error slips past checksum)"
          : " (Remainder changed &rarr; error caught by checksum)")
      );
    }

    return (
      "<strong>Step-by-Step Mathematical Comparison (" + algo + " Mod-10):</strong><br>" +
      "1. Original Payload Weighted Sum = " + origRes.sum + " (mod 10 = " + origRes.remainder + "), Expected Check Digit = " +
      origRes.expectedCheckDigit + ", Actual = " + origRes.actualCheckDigit + "<br>" +
      "2. Modified Payload Weighted Sum = " + modRes.sum + " (mod 10 = " + modRes.remainder + "), Expected Check Digit = " +
      modRes.expectedCheckDigit + ", Actual = " + modRes.actualCheckDigit + "<br>" +
      "3. Outcome: " +
      (modRes.isValid === origRes.isValid && modRes.isValid
        ? "Modified check digit still equals expected check digit (" + modRes.expectedCheckDigit + "), so validation passes silently."
        : "Expected check digit (" + modRes.expectedCheckDigit + ") no longer matches trailing digit (" + modRes.actualCheckDigit + "), so the error is flagged.")
    );
  }

  function initErrorSimulator(onRecorded) {
    const algoSelect = document.getElementById("simAlgorithm");
    const baseInput = document.getElementById("simBaseInput");
    const generateBtn = document.getElementById("simGenerateBtn");
    const errorTypeBtns = document.querySelectorAll("[data-error-type]");
    const autoRunBtn = document.getElementById("simAutoRunBtn");
    const undetectedBtn = document.getElementById("simUndetectedDemoBtn");
    const resetBtn = document.getElementById("simResetBtn");
    const manualControls = document.getElementById("simManualControls");
    const comparisonArea = document.getElementById("simComparisonArea");

    let activeErrorType = "single";
    let customNote = "";

    function setAlgorithmDefault() {
      const helper = getFormatHelper(algoSelect.value);
      baseInput.value = helper.generate();
      customNote = "";
      renderManualControls();
      renderInitialPreview();
    }

    function renderInitialPreview() {
      const helper = getFormatHelper(algoSelect.value);
      const baseRes = helper.validate(baseInput.value);
      if (baseRes.inputError) {
        comparisonArea.innerHTML =
          '<div class="result-box result-error">' +
          '<div class="result-header"><span class="status-badge badge-error">Base Input Error</span></div>' +
          '<p class="result-summary">' + global.NumberGuardStorage.escapeHTML(baseRes.message) + "</p>" +
          "</div>";
        return;
      }

      comparisonArea.innerHTML =
        '<div class="empty-state">' +
        "Base number <strong>" + global.NumberGuardStorage.escapeHTML(baseInput.value.trim()) + "</strong> (" +
        helper.label + " &bull; " + (baseRes.isValid ? "Valid" : "Invalid") +
        ') is ready. Run <strong>Auto-Simulate Error</strong>, <strong>Load Undetected Error Case</strong>, or modify digits manually above.' +
        "</div>";
    }

    function renderManualControls() {
      const baseStr = baseInput.value.trim();
      const digitPositions = getDigitPositions(baseStr);
      const count = digitPositions.length;

      if (count < 2) {
        manualControls.innerHTML = '<span class="muted-text">Enter a valid base number to unlock manual digit controls.</span>';
        return;
      }

      const posOptions = digitPositions
        .map((charIdx, dIdx) => {
          const digitVal = baseStr[charIdx];
          const label = dIdx === count - 1
            ? "Digit #" + (dIdx + 1) + " (Check: " + digitVal + ")"
            : "Digit #" + (dIdx + 1) + " (" + digitVal + ")";
          return '<option value="' + dIdx + '">' + label + "</option>";
        })
        .join("");

      const digitSelectOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
        .map((d) => '<option value="' + d + '">' + d + "</option>")
        .join("");

      if (activeErrorType === "single") {
        manualControls.innerHTML =
          '<div class="manual-field">' +
          '<label for="manSinglePos">Digit Position</label>' +
          '<select id="manSinglePos">' + posOptions + "</select>" +
          "</div>" +
          '<div class="manual-field">' +
          '<label for="manSingleVal">Replace With</label>' +
          '<select id="manSingleVal">' + digitSelectOptions + "</select>" +
          "</div>" +
          '<button type="button" class="btn btn-outline btn-sm" id="manApplyBtn">Apply Single Change</button>';

        const posSel = document.getElementById("manSinglePos");
        const valSel = document.getElementById("manSingleVal");
        const initDigit = Number(baseStr[digitPositions[0]]);
        valSel.value = String((initDigit + 1) % 10);

        document.getElementById("manApplyBtn").addEventListener("click", function () {
          const dIdx = Number(posSel.value);
          const newDigit = Number(valSel.value);
          const oldDigit = Number(baseStr[digitPositions[dIdx]]);
          customNote = newDigit === oldDigit
            ? "Selected digit matches original (" + oldDigit + "). Pick a different digit to test an error."
            : "Manually changed Digit #" + (dIdx + 1) + " from " + oldDigit + " to " + newDigit + ".";
          const modified = replaceDigitsAt(baseStr, [{ charIndex: digitPositions[dIdx], newDigit }]);
          runComparison(modified, [dIdx]);
        });
      } else if (activeErrorType === "swap") {
        manualControls.innerHTML =
          '<div class="manual-field">' +
          '<label for="manSwapA">First Position</label>' +
          '<select id="manSwapA">' + posOptions + "</select>" +
          "</div>" +
          '<div class="manual-field">' +
          '<label for="manSwapB">Second Position</label>' +
          '<select id="manSwapB">' + posOptions + "</select>" +
          "</div>" +
          '<button type="button" class="btn btn-outline btn-sm" id="manApplyBtn">Swap Selected Digits</button>';

        const swapA = document.getElementById("manSwapA");
        const swapB = document.getElementById("manSwapB");
        swapA.value = "2";
        swapB.value = "3";

        document.getElementById("manApplyBtn").addEventListener("click", function () {
          const idxA = Number(swapA.value);
          const idxB = Number(swapB.value);
          if (idxA === idxB) {
            customNote = "Choose two different positions to swap.";
            renderInitialPreview();
            return;
          }
          const valA = baseStr[digitPositions[idxA]];
          const valB = baseStr[digitPositions[idxB]];
          customNote = "Swapped Digit #" + (idxA + 1) + " (" + valA + ") with Digit #" + (idxB + 1) + " (" + valB + ").";
          const modified = swapDigitsAt(baseStr, digitPositions[idxA], digitPositions[idxB]);
          runComparison(modified, [idxA, idxB]);
        });
      } else {
        manualControls.innerHTML =
          '<div class="manual-field">' +
          '<label for="manMultiPos1">First Position</label>' +
          '<select id="manMultiPos1">' + posOptions + "</select>" +
          "</div>" +
          '<div class="manual-field">' +
          '<label for="manMultiVal1">New Digit</label>' +
          '<select id="manMultiVal1">' + digitSelectOptions + "</select>" +
          "</div>" +
          '<div class="manual-field">' +
          '<label for="manMultiPos2">Second Position</label>' +
          '<select id="manMultiPos2">' + posOptions + "</select>" +
          "</div>" +
          '<div class="manual-field">' +
          '<label for="manMultiVal2">New Digit</label>' +
          '<select id="manMultiVal2">' + digitSelectOptions + "</select>" +
          "</div>" +
          '<button type="button" class="btn btn-outline btn-sm" id="manApplyBtn">Apply Multiple Changes</button>';

        const p1 = document.getElementById("manMultiPos1");
        const v1 = document.getElementById("manMultiVal1");
        const p2 = document.getElementById("manMultiPos2");
        const v2 = document.getElementById("manMultiVal2");
        p1.value = "0";
        p2.value = "2";
        v1.value = String((Number(baseStr[digitPositions[0]]) + 1) % 10);
        v2.value = String((Number(baseStr[digitPositions[2]]) + 9) % 10);

        document.getElementById("manApplyBtn").addEventListener("click", function () {
          const i1 = Number(p1.value);
          const i2 = Number(p2.value);
          const n1 = Number(v1.value);
          const n2 = Number(v2.value);
          customNote =
            "Changed Digit #" + (i1 + 1) + " (" + baseStr[digitPositions[i1]] + "&rarr;" + n1 + ") and Digit #" +
            (i2 + 1) + " (" + baseStr[digitPositions[i2]] + "&rarr;" + n2 + ").";
          const updates = [{ charIndex: digitPositions[i1], newDigit: n1 }];
          if (i2 !== i1) updates.push({ charIndex: digitPositions[i2], newDigit: n2 });
          const modified = replaceDigitsAt(baseStr, updates);
          runComparison(modified, i1 === i2 ? [i1] : [i1, i2]);
        });
      }
    }

    function buildDigitTiles(str, highlightIndices, isModified) {
      const positions = getDigitPositions(str);
      return positions
        .map((charIdx, dIdx) => {
          const isChanged = isModified && highlightIndices.includes(dIdx);
          const isCheck = dIdx === positions.length - 1;
          let cls = "digit-tile";
          if (isChanged) cls += " is-changed";
          else if (isCheck) cls += " is-check";
          return (
            '<span class="' + cls + '">' +
            "<strong>" + str[charIdx] + "</strong>" +
            "<small>" + (isChanged ? "EDIT" : isCheck ? "CHK" : "#" + (dIdx + 1)) + "</small>" +
            "</span>"
          );
        })
        .join("");
    }

    function explainDetection(algo, errorType, detected, baseValid) {
      if (!baseValid) {
        return "Your starting base number is already invalid. Click Generate Valid to begin an error-detection test from a valid number.";
      }

      if (detected) {
        if (errorType === "single") {
          return "Every single-digit change shifts the final sum modulo 10 because all weights used in " + algo + " share no common factor with 10. Therefore, 100% of single-digit typos are detected.";
        }
        if (errorType === "swap") {
          return "Swapping digits across positions with different weights changed the weighted sum modulo 10, so the check digit flagged the transposition.";
        }
        return "The combined digit edits produced a different modulo-10 remainder, so the algorithm detected the error.";
      }

      if (errorType === "swap") {
        if (algo === "LUHN") {
          return "Luhn Blind Spot: Doubling 0 yields 0, and doubling 9 yields 18 (1 + 8 = 9). Because 0 and 9 contribute the same value in both doubled and undoubled positions, swapping 0 and 9 is never detected by Luhn.";
        }
        return "Adjacent-Swap Blind Spot: Because alternating weights (1 and 3) differ by 2, swapping two adjacent digits that differ by 5 changes the sum by 2 &times; 5 = 10, leaving Sum mod 10 unchanged.";
      }

      return "Cancelling Multi-Digit Errors: One change increased the weighted sum while the other decreased it by the same amount modulo 10, leaving the check digit identical.";
    }

    function runComparison(modifiedStr, highlightIndices) {
      const { escapeHTML, recordValidation } = global.NumberGuardStorage;
      const algo = algoSelect.value;
      const helper = getFormatHelper(algo);
      const baseStr = baseInput.value.trim();

      const origRes = helper.validate(baseStr);
      if (origRes.inputError) {
        comparisonArea.innerHTML =
          '<div class="result-box result-error">' +
          '<div class="result-header"><span class="status-badge badge-error">Base Input Error</span></div>' +
          '<p class="result-summary">' + escapeHTML(origRes.message) + "</p>" +
          "</div>";
        return;
      }

      const modRes = helper.validate(modifiedStr);
      const identical = baseStr === modifiedStr;
      const detected = origRes.isValid && !modRes.isValid;

      const verdictClass = detected ? "verdict-detected" : "verdict-undetected";
      const verdictBadge = identical
        ? "No Digit Changed"
        : detected
        ? "Error Detected"
        : "Error Undetected (Passed Validation)";

      const reason = identical
        ? "Original and modified numbers are identical. Change or swap digits to test error detection."
        : explainDetection(algo, activeErrorType, detected, origRes.isValid);

      const mathSummary = buildMathSummary(algo, origRes, modRes);

      comparisonArea.innerHTML =
        '<div class="sim-side-grid">' +
          '<div class="sim-number-card">' +
            '<h4><span>Original Number</span><span class="status-badge ' + (origRes.isValid ? "badge-valid" : "badge-invalid") + '">' + (origRes.isValid ? "Valid" : "Invalid") + "</span></h4>" +
            '<div class="sim-big-number">' + escapeHTML(baseStr) + "</div>" +
            '<div class="digit-tiles">' + buildDigitTiles(baseStr, [], false) + "</div>" +
          "</div>" +
          '<div class="sim-number-card">' +
            '<h4><span>Modified Number</span><span class="status-badge ' + (modRes.isValid ? "badge-valid" : "badge-invalid") + '">' + (modRes.isValid ? "Valid" : "Invalid") + "</span></h4>" +
            '<div class="sim-big-number">' + escapeHTML(modifiedStr) + "</div>" +
            '<div class="digit-tiles">' + buildDigitTiles(modifiedStr, highlightIndices, true) + "</div>" +
          "</div>" +
        "</div>" +
        '<div class="sim-verdict ' + verdictClass + '">' +
          '<div class="result-header">' +
            '<span class="status-badge ' + (detected ? "badge-valid" : "badge-invalid") + '">' + verdictBadge + "</span>" +
            (customNote ? "<span>" + customNote + "</span>" : "") +
          "</div>" +
          '<p class="result-summary">' + reason + "</p>" +
          '<div class="calc-formula-summary">' + mathSummary + "</div>" +
        "</div>";

      if (!identical) {
        recordValidation({
          category: "Simulator (" + helper.historyAlgorithm + ")",
          algorithm: helper.historyAlgorithm,
          recordType: "experiment",
          displayValue: algo === "LUHN" ? "" : modifiedStr,
          isValid: modRes.isValid,
          isCard: algo === "LUHN"
        });
        if (typeof onRecorded === "function") onRecorded();
      }
    }

    function simulateAutoError() {
      const baseStr = baseInput.value.trim();
      const helper = getFormatHelper(algoSelect.value);
      const baseRes = helper.validate(baseStr);
      if (baseRes.inputError) {
        runComparison(baseStr, []);
        return;
      }

      const positions = getDigitPositions(baseStr);
      if (activeErrorType === "single") {
        const dIdx = Math.floor(Math.random() * positions.length);
        const oldDigit = Number(baseStr[positions[dIdx]]);
        const offset = 1 + Math.floor(Math.random() * 9);
        const newDigit = (oldDigit + offset) % 10;
        customNote = "Changed Digit #" + (dIdx + 1) + " from " + oldDigit + " to " + newDigit + ".";
        runComparison(replaceDigitsAt(baseStr, [{ charIndex: positions[dIdx], newDigit }]), [dIdx]);
      } else if (activeErrorType === "swap") {
        let idxA = 0;
        let idxB = 1;
        for (let attempt = 0; attempt < 20; attempt++) {
          const candidate = Math.floor(Math.random() * (positions.length - 1));
          if (baseStr[positions[candidate]] !== baseStr[positions[candidate + 1]]) {
            idxA = candidate;
            idxB = candidate + 1;
            break;
          }
        }
        if (baseStr[positions[idxA]] === baseStr[positions[idxB]]) {
          for (let j = 0; j < positions.length - 1; j++) {
            if (baseStr[positions[j]] !== baseStr[positions[j + 1]]) {
              idxA = j;
              idxB = j + 1;
              break;
            }
          }
        }
        customNote = "Swapped Digit #" + (idxA + 1) + " and Digit #" + (idxB + 1) + ".";
        runComparison(swapDigitsAt(baseStr, positions[idxA], positions[idxB]), [idxA, idxB]);
      } else {
        const i1 = 0;
        const i2 = 2;
        const n1 = (Number(baseStr[positions[i1]]) + 2) % 10;
        const n2 = (Number(baseStr[positions[i2]]) + 3) % 10;
        customNote = "Changed Digit #" + (i1 + 1) + " and Digit #" + (i2 + 1) + " simultaneously.";
        runComparison(
          replaceDigitsAt(baseStr, [
            { charIndex: positions[i1], newDigit: n1 },
            { charIndex: positions[i2], newDigit: n2 }
          ]),
          [i1, i2]
        );
      }
    }

    function loadUndetectedDemo() {
      const algo = algoSelect.value;
      const helper = getFormatHelper(algo);

      if (activeErrorType === "single") {
        setErrorType("swap");
        customNote = "Switched to Swap Two Digits (100% of single-digit typos are detected). ";
      } else {
        customNote = "";
      }

      if (activeErrorType === "swap") {
        if (algo === "EAN-13") {
          baseInput.value = "4001681333933";
          renderManualControls();
          customNote += "Swapped adjacent 1 and 6 (difference = 5).";
          runComparison("4006181333933", [3, 4]);
        } else if (algo === "UPC-A") {
          baseInput.value = "036160291453";
          renderManualControls();
          customNote += "Swapped adjacent 1 and 6 (difference = 5).";
          runComparison("036610291453", [3, 4]);
        } else {
          baseInput.value = "4090000000000003";
          renderManualControls();
          customNote += "Swapped adjacent 0 and 9 (Luhn blind spot).";
          runComparison("4900000000000003", [1, 2]);
        }
        return;
      }

      // Multiple digit changes: find a mathematically valid 2-digit change on current base number
      let baseStr = baseInput.value.trim();
      if (!helper.validate(baseStr).isValid) {
        baseStr = helper.generate();
        baseInput.value = baseStr;
        renderManualControls();
      }
      const positions = getDigitPositions(baseStr);
      const i1 = 0;
      const i2 = 1;
      for (let d1 = 0; d1 <= 9; d1++) {
        if (d1 === Number(baseStr[positions[i1]])) continue;
        for (let d2 = 0; d2 <= 9; d2++) {
          if (d2 === Number(baseStr[positions[i2]])) continue;
          const candidate = replaceDigitsAt(baseStr, [
            { charIndex: positions[i1], newDigit: d1 },
            { charIndex: positions[i2], newDigit: d2 }
          ]);
          const check = helper.validate(candidate);
          if (!check.inputError && check.isValid) {
            customNote += "Two digits changed together so their effects cancelled out modulo 10.";
            runComparison(candidate, [i1, i2]);
            return;
          }
        }
      }
    }

    function setErrorType(type) {
      activeErrorType = type;
      errorTypeBtns.forEach((btn) => {
        const match = btn.getAttribute("data-error-type") === type;
        btn.classList.toggle("active", match);
        btn.setAttribute("aria-selected", String(match));
      });
      renderManualControls();
    }

    errorTypeBtns.forEach((btn) => {
      btn.addEventListener("click", function () {
        setErrorType(btn.getAttribute("data-error-type"));
      });
    });

    algoSelect.addEventListener("change", setAlgorithmDefault);
    generateBtn.addEventListener("click", setAlgorithmDefault);
    baseInput.addEventListener("input", function () {
      renderManualControls();
      renderInitialPreview();
    });

    autoRunBtn.addEventListener("click", simulateAutoError);
    undetectedBtn.addEventListener("click", loadUndetectedDemo);
    resetBtn.addEventListener("click", function () {
      customNote = "";
      renderInitialPreview();
    });

    setAlgorithmDefault();
  }

  global.NumberGuardSimulator = {
    initErrorSimulator
  };
})(window);
