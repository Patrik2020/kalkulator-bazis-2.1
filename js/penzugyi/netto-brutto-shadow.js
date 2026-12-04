(() => {
  "use strict";

  const API_BASE = "https://api.kalkulatorbazis.hu";
  const TIMEOUT_MS = 6000;
  const DEBOUNCE_MS = 300;
  const inputIds = [
    "gross", "net-input", "salary-tax-year", "salary-tax-rate", "under25", "first-married",
    "first-married-tax-base", "mother-benefit", "personal-allowance",
    "family-dependants", "family-eligible", "family-disabled", "family-claim-mode",
    "family-claim-percent", "family-claimed-tax-base", "family-omit-contribution",
  ];
  const fields = Object.fromEntries(inputIds.map((id) => [id, document.getElementById(id)]));

  let timer = null;
  let sequence = 0;
  let activeController = null;

  const resultBox = document.querySelector(".page-netto .result-box");
  const resultNet = document.getElementById("result-net");
  const resultGross = document.getElementById("result-gross");
  const resultSzja = document.getElementById("result-szja");
  const resultTb = document.getElementById("result-tb");
  const resultFamily = document.getElementById("result-family");
  const resultMarried = document.getElementById("result-married");
  const resultUnder25 = document.getElementById("result-under25");
  const resultEmployer = document.getElementById("result-employer");
  const resultDiff = document.getElementById("result-diff");

  const resultMother = document.getElementById("result-mother");
  const resultPersonal = document.getElementById("result-personal");
  const familyGuidance = document.getElementById("family-guidance");

  function format(value) {
    return new Intl.NumberFormat("hu-HU").format(Math.round(Number(value) || 0));
  }

  function numberValue(id, emptyValue) {
    const field = fields[id];
    if (!field.validity.valid) return NaN;
    return field.value === "" ? emptyValue : Number(field.value);
  }

  function parseCount(id) {
    const value = numberValue(id, 0);
    return Number.isInteger(value) && value >= 0 && value <= 20 ? value : NaN;
  }

  function showField(fieldId, visible) {
    document.getElementById(fieldId + "-field").hidden = !visible;
    fields[fieldId].disabled = !visible;
  }

  function setFamilyGuidance(message = "", invalidIds = []) {
    if (familyGuidance) {
      familyGuidance.textContent = message;
      familyGuidance.hidden = !message;
    }
    inputIds.forEach((id) => {
      const element = fields[id];
      if (!element) return;
      if (invalidIds.includes(id)) element.setAttribute("aria-invalid", "true");
      else element.removeAttribute("aria-invalid");
    });
  }

  function clearDetails() {
    [resultGross, resultSzja, resultTb, resultFamily, resultMarried, resultUnder25, resultMother, resultPersonal, resultEmployer]
      .forEach((element) => { element.textContent = ""; });
  }

  function resetResultState() {
    resultBox?.classList.remove("is-guidance", "is-technical");
  }

  function showPending() {
    resetResultState();
    resultNet.textContent = "Számítás…";
    clearDetails();
    resultDiff.textContent = "";
  }

  function showGuidance(message) {
    resetResultState();
    resultBox?.classList.add("is-guidance");
    resultNet.textContent = "Ellenőrizd a beállításokat";
    clearDetails();
    resultDiff.textContent = message;
  }

  function showTechnicalIssue(message) {
    resetResultState();
    resultBox?.classList.add("is-technical");
    resultNet.textContent = "Most nem sikerült a számítás";
    clearDetails();
    resultDiff.textContent = message;
  }

  const taxYearSelect = document.getElementById("salary-tax-year");

  let lastTaxYear;
  const claimsByYear = new Map();

  function syncTaxYear() {
    const year = taxYearSelect?.value === "2027" ? 2027 : 2026;
    const scenarios = document.getElementById("salary-rate-scenarios");
    const help = document.getElementById("salary-tax-year-help");
    if (scenarios) scenarios.hidden = year === 2027;
    if (help) help.hidden = year !== 2027;
    if (year !== lastTaxYear) {
      const married = fields["first-married-tax-base"];
      const mode = fields["family-claim-mode"];
      const family = fields["family-claimed-tax-base"];
      if (lastTaxYear !== undefined) {
        claimsByYear.set(lastTaxYear, [married.value, mode.value, family.value]);
      }
      const taxAmountYear = year === 2027;
      married.max = taxAmountYear ? "5000" : "33335";
      for (const [prefix, hideBase] of [["married", taxAmountYear], ["family", taxAmountYear]]) {
        document.getElementById(prefix + "-base-label").hidden = hideBase;
        document.getElementById(prefix + "-amount-label").hidden = !hideBase;
      }
      for (const option of mode.options ?? []) {
        if (option.value === "tax-base") option.hidden = option.disabled = taxAmountYear;
        if (option.value === "tax-amount") option.hidden = option.disabled = !taxAmountYear;
      }
      if (lastTaxYear !== undefined) {
        const previous = claimsByYear.get(year) ?? ["", "percent", "0"];
        [married.value, mode.value, family.value] = previous;
      }
      lastTaxYear = year;
    }
    return year;
  }

  function currentJob() {
    const taxYear = syncTaxYear();
    const direction = document.querySelector("input[name='calc-type']:checked")?.value || "gross-to-net";
    const amountId = direction === "gross-to-net" ? "gross" : "net-input";
    const rawAmount = fields[amountId].value.replace(/\s/gu, "");
    const firstMarried = fields["first-married"].checked;
    const claimByTaxBase = fields["family-claim-mode"].value === (taxYear === 2027 ? "tax-amount" : "tax-base");
    showField("first-married-tax-base", firstMarried);
    document.getElementById("family-percent-field").hidden = claimByTaxBase;
    fields["family-claim-percent"].disabled = claimByTaxBase;
    showField("family-claimed-tax-base", claimByTaxBase);
    if (!rawAmount) return null;
    const amount = Number(rawAmount);

    const dependants = parseCount("family-dependants");
    const eligibleDependants = parseCount("family-eligible");
    const disabledEligibleDependants = parseCount("family-disabled");
    const claimId = claimByTaxBase ? "family-claimed-tax-base" : "family-claim-percent";
    const claim = numberValue(claimId, claimByTaxBase ? 0 : 100);
    const marriedClaim = firstMarried ? numberValue("first-married-tax-base", undefined) : undefined;

    const invalidCountFields = [
      ["family-dependants", dependants],
      ["family-eligible", eligibleDependants],
      ["family-disabled", disabledEligibleDependants],
    ].filter(([, value]) => !Number.isFinite(value)).map(([id]) => id);
    if (invalidCountFields.length) {
      return {
        validationError: "Az eltartottak száma 0 és 20 közötti egész szám legyen.",
        invalidFields: invalidCountFields,
      };
    }

    const invalidFields = [
      [amountId, /^\d+$/u.test(rawAmount) && amount <= 1_000_000_000],
      [claimId, Number.isSafeInteger(claim) || (!claimByTaxBase && Number.isFinite(claim))],
      ["first-married-tax-base", marriedClaim === undefined || Number.isFinite(marriedClaim)],
    ].filter(([, valid]) => !valid).map(([id]) => id);
    if (invalidFields.length) {
      return { validationError: "Ellenőrizd a megjelölt mezők értékét és a megengedett tartományt.", invalidFields };
    }
    if (eligibleDependants > dependants) {
      return {
        validationError: "A kedvezményezett eltartottak száma nem lehet több az összes eltartott számánál.",
        invalidFields: ["family-dependants", "family-eligible"],
      };
    }
    if (disabledEligibleDependants > eligibleDependants) {
      return {
        validationError: "Az emelt kedvezményre jogosultak száma legfeljebb annyi lehet, mint a kedvezményezett eltartottaké.",
        invalidFields: ["family-disabled", "family-eligible"],
      };
    }

    const common = {
      taxYear,
      szjaRatePercent: taxYear === 2026 && Number(fields["salary-tax-rate"].value) === 9 ? 9 : 15,
      under25: fields.under25.checked,
      firstMarried,
      motherBenefit: fields["mother-benefit"].value,
      personalAllowance: fields["personal-allowance"].checked,
    };
    if (marriedClaim !== undefined) {
      common[taxYear === 2027 ? "firstMarriedClaimedTaxAmount" : "firstMarriedClaimedTaxBase"] = marriedClaim;
    }

    const omitContributionAllowance = fields["family-omit-contribution"].checked;
    if (dependants || claimByTaxBase || claim !== 100 || omitContributionAllowance) {
      common.family = {
        dependants,
        eligibleDependants,
        disabledEligibleDependants,
        ...(claimByTaxBase ? { [taxYear === 2027 ? "claimedTaxAmount" : "claimedTaxBase"]: claim } : { claimPercent: claim }),
        omitContributionAllowance,
      };
    }

    return {
      direction,
      amount,
      eligibleDependants,
      payload: direction === "gross-to-net"
        ? { gross: amount, ...common }
        : { desiredNet: amount, ...common },
    };
  }

  function renderApiResult(job, data) {
    if (!data || data.taxYear !== job.payload.taxYear || !data.taxes || !data.benefits?.family || !data.employer) return false;
    if (job.payload.taxYear === 2027 && !Number.isInteger(data.taxes.wageTaxCredit)) return false;
    const expectedRate = job.payload.szjaRatePercent;
    const confirmedRate = data.taxes.szjaRatePercent;
    if (confirmedRate !== undefined && confirmedRate !== expectedRate) return false;
    if (expectedRate === 9 && confirmedRate !== 9) return false;

    resetResultState();
    setFamilyGuidance();
    resultNet.textContent = `${format(job.direction === "gross-to-net" ? data.net : data.gross)} Ft`;
    resultGross.textContent = job.direction === "gross-to-net"
      ? `Bruttó fizetés: ${format(data.gross)} Ft`
      : `Becsült nettó: ${format(data.net)} Ft (cél: ${format(job.amount)} Ft)`;
    resultSzja.textContent = `Fizetendő SZJA (${data.taxes.szjaRatePercent ?? job.payload.szjaRatePercent}%): ${format(data.taxes.szja)} Ft`;
    resultTb.textContent = `Fizetendő TB-járulék: ${format(data.taxes.tb)} Ft`;

    const family = data.benefits.family;
    resultFamily.textContent = job.eligibleDependants > 0
      ? `Ezen a kereseten érvényesített családi kedvezmény: ${format(family.used)} Ft`
      : "";
    resultMarried.textContent = job.payload.firstMarried
      ? `Felhasznált első házas kedvezmény: ${format(data.benefits.firstMarriedSaving)} Ft`
      : "";
    resultUnder25.textContent = job.payload.under25
      ? `25 év alatti kedvezményből felhasználva: ${format(data.benefits.under25Saving)} Ft`
      : "";
    resultMother.textContent = job.payload.motherBenefit !== "none"
      ? `Felhasznált anyakedvezmény: ${format(data.benefits.motherSaving)} Ft`
      : "";
    resultPersonal.textContent = job.payload.personalAllowance
      ? `Felhasznált személyi kedvezmény: ${format(data.benefits.personalAllowanceSaving)} Ft`
      : "";
    resultEmployer.textContent = `Becsült teljes munkáltatói költség: ${format(data.employer.totalCost)} Ft`;

    const notes = Array.isArray(data.warnings) ? [...data.warnings] : [];
    if (job.payload.taxYear === 2027) notes.unshift(`2027-es adójóváírás: ${format(data.taxes.wageTaxCredit)} Ft`);
    if (job.payload.szjaRatePercent === 9) notes.unshift("9%-os összehasonlító számítás – nem a hatályos 2026-os és nem a végleges 2027-es adószabály.");
    if (family?.unusedTaxEffect > 0) {
      notes.push(
        `A családi kedvezményből ezen a kereseten még ${format(family.unusedTaxEffect)} Ft nem érvényesíthető a kiválasztott beállítások mellett. ` +
        "A fennmaradó rész jogosultságtól függően más jogosulttal közösen vagy az éves bevallásban is érvényesíthető lehet."
      );
    }
    if (job.payload.under25 && job.payload.firstMarried) {
      notes.push("A 25 év alatti és az első házas kedvezmény együttes jogosultsága az egyéni körülményektől is függ.");
    }
    resultDiff.textContent = [...new Set(notes)].join(" ");
    return true;
  }

  function endpoint(direction) {
    return `${API_BASE}/api/v1/calculators/salary/${direction}`;
  }

  async function run(job, jobSequence) {
    activeController?.abort();
    const controller = new AbortController();
    activeController = controller;
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    const started = performance.now();
    showPending();

    try {
      const response = await fetch(endpoint(job.direction), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(job.payload),
        signal: controller.signal,
        credentials: "omit",
        cache: "no-store",
      });

      if (jobSequence !== sequence) return;

      const elapsedMs = Math.round(performance.now() - started);
      if (!response.ok) {
        if (response.status === 400 || response.status === 422) {
          showGuidance("A megadott adatok egyik kombinációját nem tudjuk kiszámolni. Nézd át a mezőket, majd próbáld újra.");
        } else if (response.status === 429) {
          showTechnicalIssue("Most sok számítás érkezik egyszerre. Várj néhány másodpercet, majd próbáld újra.");
        } else {
          showTechnicalIssue("A számítás most átmenetileg nem sikerült. Próbáld újra néhány másodperc múlva.");
        }
        window.dispatchEvent(new CustomEvent("kb:salary-api", {
          detail: { status: "http_error", direction: job.direction, httpStatus: response.status, elapsedMs },
        }));
        return;
      }

      const payload = await response.json();
      if (jobSequence !== sequence) return;

      if (!renderApiResult(job, payload?.data)) {
        showTechnicalIssue("A számítás eredményét most nem tudtuk megjeleníteni. Próbáld újra néhány másodperc múlva.");
        window.dispatchEvent(new CustomEvent("kb:salary-api", {
          detail: { status: "invalid_response", direction: job.direction, elapsedMs },
        }));
        return;
      }

      window.dispatchEvent(new CustomEvent("kb:salary-api", {
        detail: {
          status: "success",
          direction: job.direction,
          ruleset: payload?.data?.ruleset || null,
          elapsedMs,
        },
      }));
    } catch (error) {
      if (jobSequence !== sequence) return;
      const elapsedMs = Math.round(performance.now() - started);
      const timeoutError = error?.name === "AbortError";
      showTechnicalIssue(timeoutError
        ? "A számítás a szokásosnál tovább tartott. Próbáld újra néhány másodperc múlva."
        : "Most nem sikerült kapcsolódni a számításhoz. Ellenőrizd az internetkapcsolatot, majd próbáld újra.");
      window.dispatchEvent(new CustomEvent("kb:salary-api", {
        detail: { status: timeoutError ? "timeout" : "network_error", direction: job.direction, elapsedMs },
      }));
    } finally {
      window.clearTimeout(timeout);
      if (activeController === controller) activeController = null;
    }
  }

  function cancel() {
    sequence += 1;
    window.clearTimeout(timer);
    activeController?.abort();
    activeController = null;
  }

  function scheduleFromUi() {
    const job = currentJob();
    if (!job) {
      cancel();
      setFamilyGuidance();
      resetResultState();
      resultNet.textContent = "–";
      clearDetails();
      resultDiff.textContent = "";
      return;
    }

    if (job.validationError) {
      cancel();
      setFamilyGuidance(
        job.validationError,
        job.invalidFields,
      );
      showGuidance(job.validationError);
      return;
    }

    setFamilyGuidance();
    showPending();
    sequence += 1;
    const jobSequence = sequence;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => run(job, jobSequence), DEBOUNCE_MS);
  }

  Object.values(fields).forEach((element) => {
    element?.addEventListener("input", scheduleFromUi);
    element?.addEventListener("change", scheduleFromUi);
  });

  document.querySelectorAll("input[name='calc-type']").forEach((radio) => {
    radio.addEventListener("change", scheduleFromUi);
  });

  window.KBSalaryApi = Object.freeze({ scheduleFromUi, cancel });
  scheduleFromUi();
})();
