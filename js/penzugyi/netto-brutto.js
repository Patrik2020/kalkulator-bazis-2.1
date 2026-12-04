function formatInput(input) {
  input?.addEventListener("input", (event) => {
    const raw = event.target.value.replace(/\s/g, "").replace(/\D/g, "");
    event.target.value = raw ? new Intl.NumberFormat("hu-HU").format(BigInt(raw)) : "";
  });
}

// Set the initial supported Hungarian tax year once. Never reset a choice in an open page.
const salaryTaxYearSelect = document.getElementById("salary-tax-year");
if (salaryTaxYearSelect && Date.now() >= Date.parse("2027-01-01T00:00:00+01:00")) {
  salaryTaxYearSelect.value = "2027";
}

const grossInput = document.getElementById("gross");
const netInput = document.getElementById("net-input");
const grossWrapper = document.getElementById("gross-wrapper");
const netWrapper = document.getElementById("net-wrapper");
const resultTitle = document.getElementById("result-title");
const resultNet = document.getElementById("result-net");
const resultGross = document.getElementById("result-gross");
const resultSzja = document.getElementById("result-szja");
const resultTb = document.getElementById("result-tb");
const resultFamily = document.getElementById("result-family");
const resultMarried = document.getElementById("result-married");
const resultUnder25 = document.getElementById("result-under25");
const resultMother = document.getElementById("result-mother");
const resultPersonal = document.getElementById("result-personal");
const resultEmployer = document.getElementById("result-employer");
const resultDiff = document.getElementById("result-diff");

formatInput(grossInput);
formatInput(netInput);

function clearResults() {
  resultNet.textContent = "–";
  [resultGross, resultSzja, resultTb, resultFamily, resultMarried, resultUnder25, resultMother, resultPersonal, resultEmployer, resultDiff]
    .forEach((element) => { element.textContent = ""; });
}

document.querySelectorAll("input[name='calc-type']").forEach((radio) => {
  radio.addEventListener("change", () => {
    const type = document.querySelector("input[name='calc-type']:checked")?.value;
    const grossToNet = type === "gross-to-net";
    grossWrapper.classList.toggle("hidden", !grossToNet);
    netWrapper.classList.toggle("hidden", grossToNet);
    resultTitle.textContent = grossToNet ? "Nettó fizetés:" : "Bruttó fizetés:";
    clearResults();
  });
});

[grossInput, netInput].forEach((input) => {
  input?.addEventListener("input", () => {
    if (!String(input.value || "").trim()) clearResults();
  });
});

clearResults();

// API-only production mode: a böngésző csak a felületet kezeli.
// A nettó–bruttó üzleti számítás kizárólag a Kalkulátor Bázis API-ban fut.
const salaryApiClientScript = document.createElement("script");
salaryApiClientScript.src = "../js/penzugyi/netto-brutto-shadow.js?v=0aa431192cb4";
salaryApiClientScript.async = true;
document.head.appendChild(salaryApiClientScript);
