// Real-world report cases: how people type results and how common labs print them.
// Guards the safety rule that a result far outside its range is never called "routine".
const fs = require("fs");
const os = require("os");
const path = require("path");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "carewise-cases-"));
for (const name of ["labPanel", "scanReport", "unreadLines", "reportAnalysis"]) {
  const source = fs.readFileSync(path.join(root, "src", `${name}.ts`), "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  fs.writeFileSync(path.join(out, `${name}.js`), js);
}
const { analyzeReportTextLocally } = require(path.join(out, "reportAnalysis.js"));

const panel = (analysis, key) => analysis.panelResults.find((item) => item.key === key);
const cases = [
  ["typed by a caregiver", "my dad's cholesterol is 240, ldl 160, hdl 35, triglycerides 210, fasting sugar 130, hba1c 7.2, bp 150/95", (a) => [
    a.riskLevel === "needs_review", panel(a, "hdl")?.status === "below", panel(a, "glucose")?.status === "above",
    panel(a, "glucose")?.generalRange === true, a.labValues.some((v) => v.label === "Blood pressure"),
  ]],
  ["Indian lab format", "HbA1c 6.8 % 4.0-5.6\nFasting Blood Sugar 126 mg/dL 70-100\nSerum Creatinine 1.4 mg/dL 0.7-1.3\nSGPT 82 U/L 0-45\nUric Acid 8.1 mg/dL 3.5-7.2", (a) => [
    a.riskLevel === "needs_review", panel(a, "alt")?.status === "above", panel(a, "creatinine")?.far === false,
  ]],
  ["thyroid far above range", "TSH 9.8 uIU/mL 0.27-4.20", (a) => [a.riskLevel === "needs_review", panel(a, "tsh")?.far === true, a.score <= 74]],
  ["anemia on a blood count", "Hemoglobin 9.1 g/dL 12.0-15.5\nWBC 13.5 x10^3/uL 4.0-11.0", (a) => [a.riskLevel === "needs_review", panel(a, "hemoglobin")?.far === true]],
  ["critical potassium", "Potassium 6.9 mmol/L 3.5-5.1 HH critical", (a) => [a.riskLevel === "urgent"]],
  ["completely normal", "Total cholesterol 172 mg/dL <200\nLDL cholesterol 92 mg/dL <100\nHDL cholesterol 58 mg/dL >39\nHbA1c 5.2 % 4.0-5.6\nGlucose fasting 88 mg/dL 70-99", (a) => [a.riskLevel === "routine", a.score >= 90]],
  // Rules .6: the digit in "vitamin D3" / "D2+D3" is part of the name, never the result.
  ["vitamin D3 with its result", "Vitamin D3 25 ng/mL 30-100 L", (a) => [a.labValues.find((v) => v.label === "Vitamin D")?.value === 25]],
  ["vitamin D2+D3 with its result", "Vitamin D2+D3 (25-OH) 41 ng/mL 30-100", (a) => [a.labValues.find((v) => v.label === "Vitamin D")?.value === 41]],
  ["vitamin D3 pending is not a result", "Vitamin D3\nPending", (a) => [!a.labValues.some((v) => v.label === "Vitamin D")]],
  ["UK units", "LDL cholesterol 4.1 mmol/L\nHDL cholesterol 0.9 mmol/L\nHbA1c 53 mmol/mol", (a) => [panel(a, "hdl")?.status === "below", a.labValues.some((v) => v.label === "A1C")]],
  ["no results in the text", "Doctor said my dad has some liver problem and his sugar is a bit high.", (a) => [a.noData === true]],
  ["serious kidney results", "Creatinine 2.3 mg/dL 0.6-1.3\neGFR 28 mL/min/1.73m2 >60", (a) => [a.riskLevel === "needs_review", panel(a, "egfr")?.far === true]],
  ["micrograms shown correctly", "Iron 40 ug/dL 60-170\nFerritin 8 ng/mL 15-150", (a) => [/ug\/dl/i.test(panel(a, "iron")?.unit || ""), panel(a, "ferritin")?.far === true]],
  ["inclusive lower limit", "HDL cholesterol 35 mg/dL >=40", (a) => [panel(a, "hdl")?.status === "below"]],
  // Second round: typed values with no range, danger levels, decimal commas and new tests.
  ["typed values with no range", "cholestrol 250, hemoglobin 8, sugar 300", (a) => [
    a.riskLevel === "needs_review", panel(a, "hemoglobin")?.status === "below", panel(a, "glucose")?.status === "above",
    a.labValues.some((v) => v.label === "Total cholesterol"),
  ]],
  ["typed creatinine alone", "creatinine 2.4", (a) => [panel(a, "creatinine")?.status === "above", a.riskLevel !== "routine"]],
  ["typed normal hemoglobin", "hemoglobin 13.5", (a) => [panel(a, "hemoglobin")?.status === "within", a.riskLevel === "routine"]],
  ["dangerously low sugar", "Glucose 45 mg/dL (70-99)", (a) => [a.riskLevel === "urgent", panel(a, "glucose")?.danger === true]],
  ["raised troponin", "Troponin I 0.8 ng/mL (<0.04)", (a) => [a.riskLevel === "urgent"]],
  ["very high INR", "INR 5.6 (0.8-1.2)\nPT 45 sec (11-13.5)", (a) => [a.riskLevel === "urgent", panel(a, "pt")?.status === "above"]],
  ["high INR below danger level", "INR 3.1 (0.8-1.2)", (a) => [a.riskLevel === "needs_review"]],
  ["very low sodium", "Sodium 118 mmol/L 135-145", (a) => [a.riskLevel === "urgent"]],
  ["European decimal commas", "Creatinine 1,4 mg/dL (0,7-1,2)\nHemoglobin 10,2 g/dL (12,0-16,0)", (a) => [
    panel(a, "creatinine")?.value === 1.4, panel(a, "creatinine")?.status === "above", panel(a, "hemoglobin")?.status === "below",
  ]],
  ["platelets with a thousands comma", "Platelets 250,000 /uL (150,000-450,000)", (a) => [panel(a, "platelets")?.status === "within"]],
  ["urine dipstick words", "Urine protein: Positive (Negative)\nUrine glucose: Negative (Negative)\nUrine blood: Trace (Negative)", (a) => [
    panel(a, "urineprotein")?.status === "above", panel(a, "urineglucose")?.status === "within", a.noData === false,
  ]],
  ["inflammation markers", "CRP 45 mg/L (<5)\nESR 60 mm/hr (0-20)", (a) => [panel(a, "esr")?.status === "above", a.riskLevel === "needs_review"]],
  ["patient ID is not a result", "Collected: 03/10/2026 10:45\nPatient ID: 448812  Age: 67\nPt ID 448812\nLDL Cholesterol 95 mg/dL (<100)", (a) => [
    !panel(a, "pt"), a.riskLevel === "routine",
  ]],
  ["Indian platelets in lakhs", "Platelet Count : 1.8 lakhs/cumm [1.5 - 4.5]\nHaemoglobin : 9.6 gm/dl [12.0 - 15.0]", (a) => [
    panel(a, "platelets")?.status === "within", panel(a, "platelets")?.danger === false, a.riskLevel !== "urgent",
    panel(a, "hemoglobin")?.unit === "gm/dl", panel(a, "hemoglobin")?.status === "below",
  ]],
  ["dangerously low platelets in lakhs", "Platelet Count 0.15 lakhs/cumm 1.5-4.5", (a) => [a.riskLevel === "urgent"]],
  ["result with no range is not called normal", "Ferritin 20", (a) => [a.riskLevel === "attention", a.findings.some((f) => f.level === "No range to compare")]],
  // Rules 2026-10-20.6: a repeated test keeps its more concerning value; a number glued to letters is not read.
  ["second potassium result is dangerous", "Potassium 4.1 mmol/L 3.5-5.1\nPotassium 6.9 mmol/L 3.5-5.1", (a) => [
    a.riskLevel === "urgent", panel(a, "potassium")?.valueText === "6.9", a.findings.some((f) => f.level === "More than one result"),
  ]],
  ["previous and current LDL", "Previous result: LDL cholesterol 98 mg/dL\nCurrent result: LDL cholesterol 151 mg/dL <100 H", (a) => [
    a.labValues.find((v) => v.label === "LDL cholesterol")?.value === 151, a.findings.some((f) => f.level === "More than one result"),
  ]],
  ["LDL goal is not a second result", "LDL cholesterol 151 mg/dL\nLDL goal <100 mg/dL", (a) => [!a.findings.some((f) => f.level === "More than one result")]],
  ["A1C misread S.9 is not read as 9", "Hemoglobin A1c S.9 % 4.0-5.6", (a) => [!a.labValues.some((v) => v.label === "A1C")]],
  ["glucose misread 1O8 is not read as 1", "Glucose 1O8 mg/dL 70-99", (a) => [!panel(a, "glucose"), a.riskLevel !== "urgent"]],
  ["blank potassium does not take the range's 3.5", "Test  Result  Units  Range\nPotassium        mmol/L  3.5-5.1\nSodium  140  mmol/L  135-145", (a) => [!panel(a, "potassium")]],
  ["blank A1C and LDL do not take the range", "Hemoglobin A1c  %  4.0-5.6\nLDL cholesterol  mg/dL  0-99", (a) => [!a.labValues.some((v) => v.label === "A1C" || v.label === "LDL cholesterol")]],
  ["an LDL target with no result is not read as LDL 100", "LDL cholesterol <100 mg/dL\nHDL cholesterol 52 mg/dL >40", (a) => [!a.labValues.some((v) => v.label === "LDL cholesterol")]],
  ["LDL with its result and target still reads the result", "LDL cholesterol 151 mg/dL <100 H", (a) => [a.labValues.find((v) => v.label === "LDL cholesterol")?.value === 151]],
  ["a date is never the range", "Previous result: Potassium 6.9 mmol/L (2025-03-01)\nPotassium 4.2 mmol/L 3.5-5.1", (a) => [
    panel(a, "potassium")?.rangeText !== "2025-03", panel(a, "potassium")?.status !== "below", a.riskLevel === "urgent",
  ]],
  // 24 Dec 2026 (same fix as the website, 23 Dec): with "(Ref ...)" after each value, the second test
  // was dropped and its H flag was put on the first test ("glucose 98 above", no potassium).
  ["two tests side by side with Ref labels", "Glucose 98 mg/dL (Ref 70-99) | Potassium 5.9 mmol/L (Ref 3.5-5.1) H", (a) => [
    panel(a, "glucose")?.status === "within", panel(a, "potassium")?.value === 5.9, panel(a, "potassium")?.status === "above",
  ]],
  ["an in-range second test after a Reference range label is not dropped", "Hemoglobin 9.1 g/dL (Reference range 13.5-17.5) L    Sodium 140 mmol/L (Reference range 136-145)", (a) => [
    panel(a, "hemoglobin")?.status === "below", panel(a, "sodium")?.value === 140, panel(a, "sodium")?.status === "within",
  ]],
  ["a test name in a reference note is not a second test", "Potassium 5.9 mmol/L H   Potassium ref 3.5-5.1", (a) => [
    panel(a, "potassium")?.value === 5.9, panel(a, "potassium")?.status === "above", panel(a, "potassium")?.rangeText === "3.5-5.1",
  ]],  // 26 Dec 2026: lines the app could not read are listed word for word above the summary, as on the
  // website, so a report is never called "within the lab's ranges" while a result is hidden.
  ["a known test printed range first, beside a normal one, is listed", "Potassium 3.5-5.1 6.9    Sodium 140 136-145", (a) => [
    panel(a, "sodium")?.status === "within", !panel(a, "potassium"), a.unreadKnown.length === 1, a.unreadKnown[0] === "Potassium 3.5-5.1 6.9    Sodium 140 136-145",
  ]],
  ["a reactive result on a test the app does not explain is listed", "Hepatitis C Antibody Reactive (Nonreactive)\nPotassium 4.2 mmol/L 3.5-5.1", (a) => [
    a.unreadFlagged.length === 1, a.unreadFlagged[0] === "Hepatitis C Antibody Reactive (Nonreactive)", panel(a, "potassium")?.status === "within",
  ]],
  ["a negative result is not listed", "Hepatitis C Antibody Nonreactive (Nonreactive)\nCOVID-19 PCR Not detected\nPotassium 4.2 mmol/L 3.5-5.1", (a) => [a.unreadFlagged.length === 0]],
  ["a Spanish result line is listed", "Potasio 6,9 mmol/L 3,5-5,1 CRITICO\nTSH 2.1 mIU/L 0.4-4.5", (a) => [a.unreadFlagged.length === 1, /^Potasio/.test(a.unreadFlagged[0] || "")]],
  ["a pending result is listed as having no result", "Potassium PENDING\nSodium 140 mmol/L 136-145", (a) => [a.noResult.length === 1, a.noResult[0] === "Potassium PENDING", !panel(a, "potassium")]],
  ["a name, a blank line and its result are listed", "Potassium\n\n6.4 mmol/L 3.5-5.1\nSodium 140 mmol/L 136-145", (a) => [!panel(a, "potassium"), a.unreadKnown.includes("Potassium"), a.unreadKnown.includes("6.4 mmol/L 3.5-5.1")]],
  ["an ordinary report has no notice", "Sodium 140 mmol/L 136-145\nPotassium 4.2 mmol/L 3.5-5.1\nTSH 2.1 mIU/L 0.4-4.5", (a) => [a.unreadKnown.length === 0 && a.unreadFlagged.length === 0 && a.noResult.length === 0]],
  // Photo misreads, from the website (13-15 Dec): nothing is read rather than a wrong value, and the line is listed.
  ["a letter after a number is not read as a shorter number", "Glucose 45O mg/dL 70-99\nSodium 140 mmol/L 136-145", (a) => [!panel(a, "glucose"), a.unreadKnown.includes("Glucose 45O mg/dL 70-99")]],
  ["a decimal split by a space is not read as a whole number", "Potassium 6. 4 mmol/L 3.5-5.1\nPotassium 6 . 4 mmol/L 3.5-5.1", (a) => [!panel(a, "potassium"), a.unreadKnown.length === 2]],
  ["a misread letter in the range is not read as a different range", "Hemoglobin 9.1 g/dL l2.0-15.5\nCreatinine 2.1 mg/dL O.6-1.2", (a) => [!panel(a, "hemoglobin"), !panel(a, "creatinine"), a.unreadKnown.length === 2]],
  ["a digit misread inside a name is listed", "P0tassium 6.4 mmol/L 3.5-5.1\nSodium 140 mmol/L 136-145", (a) => [a.unreadFlagged.includes("P0tassium 6.4 mmol/L 3.5-5.1")]],
  ["ordinary values are still read", "Glucose 98 mg/dL 70-99\nVitamin B12 450 pg/mL 200-900\nHemoglobin 12.0 g/dL 12.0-15.5", (a) => [panel(a, "glucose")?.value === 98, panel(a, "b12")?.value === 450, panel(a, "hemoglobin")?.status === "within"]],
];

let failed = 0;
for (const [name, text, check] of cases) {
  const results = check(analyzeReportTextLocally(text));
  const ok = results.every(Boolean);
  if (!ok) failed += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${ok ? "" : ` (checks: ${results.map((r) => (r ? "ok" : "x")).join(" ")})`}`);
}
fs.rmSync(out, { recursive: true, force: true });
if (failed) {
  console.error(`${failed} report case(s) failed.`);
  process.exit(1);
}
console.log(`All ${cases.length} report cases passed.`);
