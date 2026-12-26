// Reads any lab row ("Test  value  unit  reference range  flag") and compares it
// with the range and flags the lab itself printed, so it works for tests whose
// normal range depends on the lab, age or sex. Plain-language glossary for
// common tests in English and draft Spanish. Education only.
// The website runs a JavaScript copy of this file; keep the two identical.

export type LabPanelStatus = "within" | "above" | "below" | "critical" | "outside" | "unknown";
export type LabPanelResult = {
  key: string;
  name: string;
  value: number;
  valueText: string;
  unit: string;
  rangeText: string;
  flag: string;
  status: LabPanelStatus;
  // Far outside the range: past 1.5x the upper limit or under two-thirds of the lower one,
  // or more than half the range's width beyond it.
  far: boolean;
  // True when the lab printed no range and a common general guide was used instead.
  generalRange: boolean;
  // At a level many labs treat as a critical value (for example glucose under 54 mg/dL
  // or a raised troponin), whatever range was printed: contact a doctor today.
  danger: boolean;
  // Set when the report prints this test again with a different value ("Potassium 4.1" then
  // "Potassium 6.9"). The more concerning reading is kept and both are named, so a second,
  // dangerous value is never dropped silently.
  otherValueText?: string;
};

type LabTest = { key: string; name: string; es: string; aliases: string[]; what: string; whatEs: string };

// Tests handled by the main report reader (LDL, total cholesterol, triglycerides,
// A1C, vitamin D, blood pressure) are deliberately not listed here.
export const LAB_TESTS: LabTest[] = [
  { key: "wbc", name: "White blood cells", es: "Glóbulos blancos", aliases: ["white blood cell count", "white blood cells", "white cell count", "wbc", "leukocytes", "leucocytes", "total leucocyte count", "total leukocyte count", "leucocyte count", "leukocyte count"], what: "Cells that fight infection.", whatEs: "Células que combaten las infecciones." },
  { key: "rbc", name: "Red blood cells", es: "Glóbulos rojos", aliases: ["red blood cell count", "red blood cells", "red cell count", "rbc", "erythrocytes"], what: "Cells that carry oxygen around the body.", whatEs: "Células que llevan oxígeno por el cuerpo." },
  { key: "hemoglobin", name: "Hemoglobin", es: "Hemoglobina", aliases: ["hemoglobin(?![\\s(]*(?:hb)?a1c)", "haemoglobin(?![\\s(]*(?:hb)?a1c)", "hgb", "hb(?!a1c)"], what: "The protein in red blood cells that carries oxygen; low levels can mean anemia.", whatEs: "La proteína de los glóbulos rojos que lleva oxígeno; si está baja puede indicar anemia." },
  { key: "hematocrit", name: "Hematocrit", es: "Hematocrito", aliases: ["hematocrit", "haematocrit", "hct", "packed cell volume"], what: "The share of your blood made up of red blood cells.", whatEs: "La parte de la sangre formada por glóbulos rojos." },
  { key: "mcv", name: "MCV (red cell size)", es: "VCM (tamaño de glóbulos rojos)", aliases: ["mean corpuscular volume", "mean cell volume", "mcv"], what: "The average size of your red blood cells.", whatEs: "El tamaño promedio de los glóbulos rojos." },
  { key: "mch", name: "MCH", es: "HCM", aliases: ["mean corpuscular hemoglobin(?! concentration)", "mean cell ha?emoglobin(?! concentration)", "mch(?!c)"], what: "The average amount of hemoglobin in each red blood cell.", whatEs: "La cantidad promedio de hemoglobina en cada glóbulo rojo." },
  { key: "mchc", name: "MCHC", es: "CHCM", aliases: ["mean corpuscular hemoglobin concentration", "mean cell ha?emoglobin concentration", "mchc"], what: "How concentrated the hemoglobin is inside red blood cells.", whatEs: "Qué tan concentrada está la hemoglobina dentro de los glóbulos rojos." },
  { key: "rdw", name: "RDW (red cell size variation)", es: "ADE (variación de tamaño)", aliases: ["red cell distribution width", "red cell distribution", "rdw"], what: "How much your red blood cells vary in size.", whatEs: "Cuánto varía el tamaño de los glóbulos rojos." },
  { key: "platelets", name: "Platelets", es: "Plaquetas", aliases: ["platelet count", "platelets", "plt", "thrombocytes"], what: "Cell pieces that help your blood clot.", whatEs: "Fragmentos de células que ayudan a coagular la sangre." },
  { key: "neutrophils", name: "Neutrophils", es: "Neutrófilos", aliases: ["neutrophils", "neutrophil"], what: "The most common white blood cell; they fight bacteria.", whatEs: "El glóbulo blanco más común; combate bacterias." },
  { key: "lymphocytes", name: "Lymphocytes", es: "Linfocitos", aliases: ["lymphocytes", "lymphs"], what: "White blood cells that fight viruses and make antibodies.", whatEs: "Glóbulos blancos que combaten virus y producen anticuerpos." },
  { key: "monocytes", name: "Monocytes", es: "Monocitos", aliases: ["monocytes"], what: "White blood cells that clean up germs and damaged cells.", whatEs: "Glóbulos blancos que limpian gérmenes y células dañadas." },
  { key: "eosinophils", name: "Eosinophils", es: "Eosinófilos", aliases: ["eosinophils", "eos"], what: "White blood cells involved in allergies and parasites.", whatEs: "Glóbulos blancos relacionados con alergias y parásitos." },
  { key: "basophils", name: "Basophils", es: "Basófilos", aliases: ["basophils", "basos"], what: "A rare white blood cell involved in allergic reactions.", whatEs: "Un glóbulo blanco poco común relacionado con reacciones alérgicas." },
  { key: "glucose", name: "Glucose (blood sugar)", es: "Glucosa (azúcar en sangre)", aliases: ["fasting blood sugar", "fasting blood glucose", "fasting sugar", "fasting glucose", "glucose", "blood sugar", "fbs", "random blood sugar", "rbs", "sugar"], what: "The sugar level in your blood when the sample was taken.", whatEs: "El nivel de azúcar en la sangre cuando se tomó la muestra." },
  { key: "bun", name: "BUN (urea nitrogen)", es: "BUN (nitrógeno ureico)", aliases: ["blood urea nitrogen", "urea nitrogen", "bun", "urea"], what: "A waste product the kidneys remove; used to check kidney function.", whatEs: "Un desecho que eliminan los riñones; ayuda a revisar su función." },
  { key: "creatinine", name: "Creatinine", es: "Creatinina", aliases: ["creatinine"], what: "A muscle waste product the kidneys remove; used to check kidney function.", whatEs: "Un desecho de los músculos que eliminan los riñones; ayuda a revisar su función." },
  { key: "egfr", name: "eGFR (kidney filtering)", es: "TFGe (filtración renal)", aliases: ["estimated gfr", "egfr", "gfr"], what: "An estimate of how well your kidneys filter blood.", whatEs: "Una estimación de qué tan bien filtran la sangre los riñones." },
  { key: "sodium", name: "Sodium", es: "Sodio", aliases: ["sodium"], what: "A salt that helps balance fluids and nerves.", whatEs: "Una sal que ayuda a equilibrar los líquidos y los nervios." },
  { key: "potassium", name: "Potassium", es: "Potasio", aliases: ["potassium"], what: "A mineral important for heart rhythm and muscles.", whatEs: "Un mineral importante para el ritmo del corazón y los músculos." },
  { key: "chloride", name: "Chloride", es: "Cloruro", aliases: ["chloride"], what: "A salt that helps balance fluids and acid in the body.", whatEs: "Una sal que ayuda a equilibrar los líquidos y la acidez del cuerpo." },
  { key: "co2", name: "Bicarbonate (CO2)", es: "Bicarbonato (CO2)", aliases: ["carbon dioxide, total", "carbon dioxide", "bicarbonate", "co2", "hco3"], what: "Shows the acid and base balance in your blood.", whatEs: "Muestra el equilibrio entre ácido y base en la sangre." },
  { key: "calcium", name: "Calcium", es: "Calcio", aliases: ["calcium"], what: "A mineral for bones, muscles and nerves.", whatEs: "Un mineral para los huesos, los músculos y los nervios." },
  { key: "protein", name: "Total protein", es: "Proteína total", aliases: ["protein, total", "total protein"], what: "The total amount of protein in your blood.", whatEs: "La cantidad total de proteína en la sangre." },
  { key: "albumin", name: "Albumin", es: "Albúmina", aliases: ["albumin(?!\\s*\\/)"], what: "A protein made by the liver that keeps fluid in your blood vessels.", whatEs: "Una proteína del hígado que mantiene el líquido dentro de los vasos." },
  { key: "globulin", name: "Globulin", es: "Globulina", aliases: ["globulin, total", "globulin"], what: "A group of proteins that includes antibodies.", whatEs: "Un grupo de proteínas que incluye los anticuerpos." },
  { key: "bilirubin", name: "Bilirubin, total", es: "Bilirrubina total", aliases: ["bilirubin, total", "total bilirubin", "bilirubin(?!,? direct)"], what: "A yellow substance from old red blood cells, cleared by the liver.", whatEs: "Una sustancia amarilla de glóbulos rojos viejos que elimina el hígado." },
  { key: "alp", name: "Alkaline phosphatase", es: "Fosfatasa alcalina", aliases: ["alkaline phosphatase", "alk phos", "alp"], what: "An enzyme from the liver and bones.", whatEs: "Una enzima del hígado y los huesos." },
  { key: "alt", name: "ALT (liver enzyme)", es: "ALT (enzima hepática)", aliases: ["alt \\(sgpt\\)", "alanine aminotransferase", "sgpt", "alt"], what: "A liver enzyme; higher levels can mean the liver is irritated.", whatEs: "Una enzima del hígado; si está alta puede indicar irritación del hígado." },
  { key: "ast", name: "AST (liver enzyme)", es: "AST (enzima hepática)", aliases: ["ast \\(sgot\\)", "aspartate aminotransferase", "sgot", "ast"], what: "An enzyme in the liver and muscles.", whatEs: "Una enzima del hígado y los músculos." },
  { key: "ggt", name: "GGT (liver enzyme)", es: "GGT (enzima hepática)", aliases: ["gamma[\\s-]*glutamyl\\s*transferase", "gamma[\\s-]*glutamyl\\s*transpeptidase", "gamma[\\s-]*gt", "ggt", "ggtp"], what: "An enzyme from the liver and bile ducts.", whatEs: "Una enzima del hígado y las vías biliares." },
  { key: "hdl", name: "HDL cholesterol", es: "Colesterol HDL", aliases: ["hdl cholesterol", "cholesterol, hdl", "hdl-c", "hdl"], what: "The 'good' cholesterol that helps remove other cholesterol.", whatEs: "El colesterol 'bueno' que ayuda a eliminar otro colesterol." },
  { key: "nonhdl", name: "Non-HDL cholesterol", es: "Colesterol no HDL", aliases: ["non-hdl cholesterol", "non hdl cholesterol", "non-hdl"], what: "All the cholesterol except HDL.", whatEs: "Todo el colesterol excepto el HDL." },
  { key: "tsh", name: "TSH (thyroid)", es: "TSH (tiroides)", aliases: ["thyroid stimulating hormone", "tsh"], what: "A hormone that tells the thyroid how hard to work.", whatEs: "Una hormona que indica a la tiroides cuánto trabajar." },
  { key: "ft4", name: "Free T4 (thyroid)", es: "T4 libre (tiroides)", aliases: ["free t4", "t4, free", "free thyroxine"], what: "The main thyroid hormone in your blood.", whatEs: "La principal hormona tiroidea en la sangre." },
  { key: "ft3", name: "Free T3 (thyroid)", es: "T3 libre (tiroides)", aliases: ["free t3", "t3, free"], what: "The active form of thyroid hormone.", whatEs: "La forma activa de la hormona tiroidea." },
  { key: "ferritin", name: "Ferritin", es: "Ferritina", aliases: ["ferritin"], what: "Shows how much iron your body has stored.", whatEs: "Muestra cuánto hierro tiene guardado el cuerpo." },
  { key: "tibc", name: "Iron binding capacity (TIBC)", es: "Capacidad de fijación de hierro", aliases: ["iron binding capacity", "tibc"], what: "How much iron your blood could carry.", whatEs: "Cuánto hierro podría transportar la sangre." },
  { key: "iron", name: "Iron", es: "Hierro", aliases: ["iron, total", "serum iron", "iron(?! binding| saturation|,? sat)"], what: "The iron in your blood, needed to make hemoglobin.", whatEs: "El hierro en la sangre, necesario para formar hemoglobina." },
  { key: "b12", name: "Vitamin B12", es: "Vitamina B12", aliases: ["vitamin b12", "vitamin b-12", "b12", "cobalamin"], what: "A vitamin needed for nerves and red blood cells.", whatEs: "Una vitamina necesaria para los nervios y los glóbulos rojos." },
  { key: "folate", name: "Folate", es: "Folato", aliases: ["folate", "folic acid"], what: "A B vitamin needed to make new cells.", whatEs: "Una vitamina B necesaria para formar células nuevas." },
  { key: "uricacid", name: "Uric acid", es: "Ácido úrico", aliases: ["uric acid", "serum urate", "urate"], what: "A waste product; high levels can be linked to gout.", whatEs: "Un desecho; si está alto puede relacionarse con la gota." },
  { key: "magnesium", name: "Magnesium", es: "Magnesio", aliases: ["magnesium"], what: "A mineral for muscles, nerves and heart rhythm.", whatEs: "Un mineral para los músculos, los nervios y el ritmo cardíaco." },
  { key: "phosphorus", name: "Phosphorus", es: "Fósforo", aliases: ["phosphorus", "phosphate"], what: "A mineral that works with calcium for bones.", whatEs: "Un mineral que trabaja con el calcio para los huesos." },
  { key: "crp", name: "CRP (inflammation)", es: "PCR (inflamación)", aliases: ["c-reactive protein", "c reactive protein", "hs-crp", "crp"], what: "A marker of inflammation in the body.", whatEs: "Un marcador de inflamación en el cuerpo." },
  { key: "inr", name: "INR (blood clotting)", es: "INR (coagulación)", aliases: ["pt\\/inr", "inr"], what: "How long your blood takes to clot compared with normal; often checked for people on blood thinners.", whatEs: "Cuánto tarda la sangre en coagular comparado con lo normal; se revisa a menudo en personas que toman anticoagulantes." },
  { key: "pt", name: "Prothrombin time (PT)", es: "Tiempo de protrombina (TP)", aliases: ["prothrombin time", "pt(?=\\s*:?\\s*\\d+(?:\\.\\d+)?\\s*(?:sec|s\\b|seconds))"], what: "The time your blood takes to clot, in seconds.", whatEs: "El tiempo que tarda la sangre en coagular, en segundos." },
  { key: "troponin", name: "Troponin (heart)", es: "Troponina (corazón)", aliases: ["high[- ]sensitivity troponin(?: [it])?", "hs-?tn[it]", "troponin [it]", "troponin"], what: "A protein released when the heart muscle is injured.", whatEs: "Una proteína que se libera cuando el músculo del corazón sufre daño." },
  { key: "esr", name: "ESR (inflammation)", es: "VSG (inflamación)", aliases: ["erythrocyte sedimentation rate", "sed rate", "esr"], what: "A general marker of inflammation in the body.", whatEs: "Un marcador general de inflamación en el cuerpo." },
  { key: "urineprotein", name: "Urine protein", es: "Proteína en orina", aliases: ["urine protein", "protein,? urine"], what: "Protein in the urine; kidneys usually keep it in the blood.", whatEs: "Proteína en la orina; los riñones suelen mantenerla en la sangre." },
  { key: "urineglucose", name: "Urine glucose", es: "Glucosa en orina", aliases: ["urine glucose", "glucose,? urine", "urine sugar"], what: "Sugar in the urine, which can appear when blood sugar is high.", whatEs: "Azúcar en la orina, que puede aparecer cuando el azúcar en sangre está alto." },
  { key: "urineblood", name: "Urine blood", es: "Sangre en orina", aliases: ["urine blood", "blood,? urine", "occult blood,? urine"], what: "Traces of blood in the urine.", whatEs: "Rastros de sangre en la orina." },
  { key: "urineketones", name: "Urine ketones", es: "Cetonas en orina", aliases: ["urine ketones?", "ketones?,? urine", "ketones"], what: "Ketones appear when the body burns fat for energy instead of sugar.", whatEs: "Las cetonas aparecen cuando el cuerpo usa grasa en lugar de azúcar para obtener energía." },
  { key: "psa", name: "PSA (prostate)", es: "PSA (próstata)", aliases: ["prostate specific antigen", "psa"], what: "A protein made by the prostate.", whatEs: "Una proteína producida por la próstata." }
];

export const UNIT_PATTERN = /(?:x\s?10\^?E?\d+\s?\/\s?[uµμ]?l|10\^?\d+\s?\/\s?[uµμ]?l|[km]\/[uµμ]l|thousand\/[uµμ]l|million\/[uµμ]l|cells\/[uµμ]l|ml\/min(?:\/1\.73\s?m2)?|mg\/dl|(?:[uµμ]|mc)g\/dl|(?:[uµμ]|mc)g\/l|(?:[uµμ]|mc)g\/ml|gm\/dl|g\/dl|g\/l|mg\/l|lakhs?\s?\/\s?(?:cu\.?\s?mm|[uµμ]l)|lakhs?|mmol\/l|[uµμ]mol\/l|nmol\/l|pmol\/l|meq\/l|miu\/l|[uµμ]iu\/ml|iu\/l|u\/l|ng\/ml|ng\/dl|ng\/l|pg\/ml|mm\/hr?|seconds|sec|fl|pg|%)/i;
export const RANGE_PATTERN = /(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)|(<=?|>=?|≤|≥)\s*(\d+(?:\.\d+)?)/;
// Dates ("2025-03-01", "03/01/2025", "01.03.2025", never a range like "8.6-10.3") are blanked out before a range is looked for, so a date is
// never read as the lab's range.
// A letter misread for a digit in photo text ("45O", "O.6", "l2.0").
export const OCR_GLUED_LETTER = /(?<![A-Za-z])[OoIl|](?=[.,]?\d)|(?<=\d[.,]?)[OoIlS|](?![A-Za-z])/;
export const DATE_PATTERN = /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b\d{1,2}\.\d{1,2}\.\d{4}\b/g;
const FLAG_PATTERN = /(?:^|[\s(])(HH|LL|H|L|High|Low|HIGH|LOW|Critical|CRITICAL|CRIT|Panic|PANIC|Abnormal|ABNORMAL)(?=[\s*)]|$)/;
export const COMPILED = LAB_TESTS.map((test) => ({ test, patterns: test.aliases.map((alias) => new RegExp(`\\b${alias}\\b`, "i")) }));

function statusFrom(value: number, flag: string, low: number | null, high: number | null, bound: string): LabPanelStatus {
  const upper = flag.toUpperCase();
  if (["HH", "LL", "CRITICAL", "CRIT", "PANIC"].includes(upper)) return "critical";
  if (upper === "H" || upper === "HIGH") return "above";
  if (upper === "L" || upper === "LOW") return "below";
  if (upper === "ABNORMAL") return "outside";
  if (low !== null && high !== null) return value < low ? "below" : value > high ? "above" : "within";
  // "<200" puts 200 itself out of range; "<=200" or "≤200" keeps it in.
  if (bound.startsWith("<") || bound === "≤") return high !== null && (bound.includes("=") || bound === "≤" ? value > high : value >= high) ? "above" : "within";
  if (bound.startsWith(">") || bound === "≥") return low !== null && (bound.includes("=") || bound === "≥" ? value < low : value <= low) ? "below" : "within";
  return "unknown";
}

function farFrom(status: LabPanelStatus, value: number, low: number | null, high: number | null): boolean {
  if (status !== "above" && status !== "below") return false;
  const width = low !== null && high !== null && high > low ? high - low : 0;
  if (status === "above" && high) return value >= high * 1.5 || (width > 0 && value - high > 0.5 * width);
  if (status === "below" && low) return value <= low * 0.67 || (width > 0 && low - value > 0.5 * width);
  return false;
}

// Common reference points used only when the lab printed no range, so typed results
// like "fasting sugar 130" or "hdl 35" are still compared. Shown as a general guide.
function generalRangeFor(key: string, line: string, value: number, unit: string): { low: number | null; high: number | null; bound: string; text: string } | null {
  const mmol = /mmol/i.test(unit) || (!unit && value < 25);
  if (key === "glucose" && /fasting|\bfbs\b/i.test(line)) {
    return mmol ? { low: 3.9, high: 5.5, bound: "", text: "3.9-5.5 (general guide, fasting)" } : { low: 70, high: 99, bound: "", text: "70-99 (general guide, fasting)" };
  }
  if (key === "hdl") {
    return mmol ? { low: 1.0, high: null, bound: ">=", text: "1.0 or higher (general guide)" } : { low: 40, high: null, bound: ">=", text: "40 or higher (general guide)" };
  }
  // Adult reference points; the lab's own range always wins when one is printed.
  const guide = (low: number | null, high: number | null, text: string, bound = "") => ({ low, high, bound, text: `${text} (general guide)` });
  switch (key) {
    case "glucose": return mmol ? guide(3.9, 7.8, "3.9-7.8, any time of day") : guide(70, 140, "70-140, any time of day");
    case "hemoglobin": return value > 25 ? guide(120, 175, "120-175 g/L") : guide(12, 17.5, "12-17.5");
    case "creatinine": return /mol/i.test(unit) || value > 20 ? guide(53, 115, "53-115") : guide(0.6, 1.3, "0.6-1.3");
    case "egfr": return guide(60, null, "60 or higher", ">=");
    case "potassium": return guide(3.5, 5.1, "3.5-5.1");
    case "sodium": return guide(135, 145, "135-145");
    case "calcium": return value > 5 ? guide(8.5, 10.2, "8.5-10.2") : guide(2.1, 2.6, "2.1-2.6");
    case "platelets": return /lakh/i.test(unit) ? guide(1.5, 4.5, "1.5-4.5 lakh") : value > 2000 ? guide(150000, 450000, "150,000-450,000") : guide(150, 450, "150-450");
    case "wbc": return value > 300 ? guide(4000, 11000, "4,000-11,000") : guide(4, 11, "4-11");
    case "tsh": return guide(0.4, 4.0, "0.4-4.0");
    default: return null;
  }
}

// PENDING CLINICIAN REVIEW (docs/clinical-rules-for-review.md), like every urgency rule.
// Levels many hospital labs phone through as critical values. Deliberately
// conservative: only clearly dangerous numbers, in the units the result uses.
// Platelet counts are printed per µL, in thousands, or (in India) in lakhs; bring them to thousands.
function plateletsInThousands(value: number, unit: string, high: number | null): number {
  if (/lakh/i.test(unit) || (high !== null && high < 50)) return value * 100;
  return value > 2000 ? value / 1000 : value;
}

function dangerFrom(key: string, value: number, unit: string, status: LabPanelStatus, high: number | null = null): boolean {
  const mmol = /mmol/i.test(unit);
  switch (key) {
    case "glucose": return mmol || (!unit && value < 25) ? value < 3.0 || value > 22.2 : value < 54 || value > 400;
    case "potassium": return value < 2.8 || value > 6.2;
    case "sodium": return value < 120 || value > 160;
    case "calcium": return value > 5 ? value < 6.5 || value > 13 : value < 1.63 || value > 3.25;
    case "hemoglobin": return value > 25 ? value < 70 : value < 7;
    case "platelets": return plateletsInThousands(value, unit, high) < 20;
    case "inr": return value >= 5;
    // A raised troponin can mean heart injury: never something to wait on.
    case "troponin": return status === "above";
    default: return false;
  }
}

// Urine dipstick results are words: Negative, Trace, Positive, 1+ to 4+, Small, Moderate, Large.
const QUALITATIVE = /^[\s:=-]*(negative|neg|nil|absent|not detected|trace|positive|pos|present|detected|small|moderate|large|[1-4]\+)/i;
function qualitativeFrom(word: string): { value: number; status: LabPanelStatus; far: boolean } {
  const w = word.toLowerCase();
  if (/^(negative|neg|nil|absent|not detected)$/.test(w)) return { value: 0, status: "within", far: false };
  if (w === "trace" || w === "1+" || w === "small") return { value: 1, status: "above", far: false };
  if (w === "3+" || w === "4+" || w === "large") return { value: 3, status: "above", far: true };
  return { value: 2, status: "above", far: false };
}

// "1,4" (European decimal comma) becomes 1.4 and "250,000" becomes 250000, so values
// and ranges read correctly; common misspellings of test names are corrected.
export function normalizeReportText(text: string): string {
  return String(text || "")
    .replace(/(\d),(\d{3})(?![\d,])/g, "$1$2")
    .replace(/(\d),(\d{1,2})(?![\d])/g, "$1.$2")
    .replace(/\bcholest(?:rol|erol|eral|orol)\b/gi, "cholesterol")
    .replace(/\bh(?:a?e)?moglobi?n\b/gi, "hemoglobin");
}

// Typed notes often list several results on one line ("ldl 160, hdl 35, sugar 130").
// Split those into parts; lab rows (which print a range) and "Cholesterol, Total 226" stay whole.
function splitTypedLine(line: string): string[] {
  const numbers = line.match(/\d+(?:\.\d+)?/g) || [];
  if (numbers.length < 3 || /\d\s*(?:-|–|to)\s*\d|[<>≤≥]=?\s*\d/.test(line)) return [line];
  // A piece with no number is part of the next test's name ("PSA, Total 4.6"), so it is kept with it.
  const pieces = line.split(/(\s*(?:[,;]|\band\b)\s*(?=[a-z]))/i);
  const parts: string[] = [];
  let current = pieces[0];
  for (let i = 1; i < pieces.length; i += 2) {
    if (/\d/.test(current)) {
      parts.push(current);
      current = pieces[i + 1];
    } else current += pieces[i] + pieces[i + 1];
  }
  parts.push(current);
  return parts;
}

// A long test name can wrap in a PDF table cell, leaving the name on the line above its
// value ("Sed Rate by Modified" / "12 mm/h 0-20"). Join a short line with no numbers to
// the next line when that line starts with the value.
function joinWrappedNames(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!/\d/.test(line) && line.trim().length > 1 && line.trim().length <= 40 && /^\s*[<>]?\d/.test(lines[i + 1] || "")) {
      out.push(`${line.trim()} ${lines[i + 1].trim()}`);
      i += 1;
    } else out.push(line);
  }
  return out;
}

// One result per test; each line is matched to the test named earliest on it.
// Some reports print two tests side by side ("Sodium 139 136-145   Potassium 5.6 H 3.5-5.1").
// Split before a later test name when a number sits between it and the previous one and
// the later name is followed by its own number, so "LDL cholesterol 148" stays whole.
// Tests read by their own rules (lipids, A1C, vitamin D) still mark where a side-by-side row splits.
const SPLIT_ONLY_NAMES = [String.raw`\b(?:hemoglobin\s*a1c|hba1c|a1c)\b`, String.raw`\bldl\b`, String.raw`\b(?:total cholesterol|cholesterol,?\s*total)\b`, String.raw`\btriglycerides\b`, String.raw`\bvitamin d\b`];
export const COMPILED_GLOBAL = [...COMPILED.flatMap(({ patterns }) => patterns.map((pattern) => pattern.source)), ...SPLIT_ONLY_NAMES].map((source) => new RegExp(source, "gi"));
// Names inside brackets are notes ("eGFR 44 (creatinine-based)"), never a second test.
function depthBefore(line: string, index: number): number {
  return (line.slice(0, index).match(/\(/g) || []).length - (line.slice(0, index).match(/\)/g) || []).length;
}
export function splitSideBySide(line: string): string[] {
  const names = COMPILED_GLOBAL.flatMap((pattern) => [...line.matchAll(pattern)].map((match) => ({ index: match.index ?? 0, end: (match.index ?? 0) + match[0].length })));
  if (names.length < 2) return [line];
  names.sort((a, b) => a.index - b.index || b.end - a.end);
  const cuts: number[] = [];
  let previousEnd = names[0].end;
  names.slice(1).forEach((name) => {
    if (name.index < previousEnd) return;
    // 24 Dec 2026: a name followed by its own value and then "(Ref 3.5-5.1)" was not split off, so the
    // second test was lost and its flag was put on the first. Skip a name only when "ref" comes before its number.
    if (/\d/.test(line.slice(previousEnd, name.index)) && /^[^\d\n<>()]{0,25}(?:\([^)\n]{1,20}\)[^\d\n<>()]{0,10})?\d/.test(line.slice(name.end)) && !/^[^\d]*\bref/i.test(line.slice(name.end, name.end + 25)) && depthBefore(line, name.index) === 0) {
      cuts.push(name.index);
      previousEnd = name.end;
    }
  });
  if (!cuts.length) return [line];
  return [0, ...cuts].map((start, i) => line.slice(start, cuts[i] ?? line.length));
}

// Cuts a line's tail at the next test name followed by its own number, so a range or flag
// read after a value never comes from the test printed beside it.
export function cutAtNextTest(rest: string): string {
  let cut = rest.length;
  COMPILED_GLOBAL.forEach((pattern) => {
    for (const match of rest.matchAll(pattern)) {
      const index = match.index ?? 0;
      if (index < cut && /^[^\d\n<>()]{0,25}(?:\([^)\n]{1,20}\)[^\d\n<>()]{0,10})?\d/.test(rest.slice(index + match[0].length)) && depthBefore(rest, index) === 0) cut = index;
    }
  });
  return rest.slice(0, cut);
}

// How concerning a reading is, so a repeated test keeps its most concerning value.
function readingConcern(item: LabPanelResult): number {
  if (item.danger) return 4;
  if (item.status === "critical") return 3;
  if (item.far) return 2;
  return item.status === "within" || item.status === "unknown" ? 0 : 1;
}

// One result per test; each line is matched to the test named earliest on it. A test printed
// again with a different value keeps its most concerning reading and names the other one.
export function readLabPanel(text: string): LabPanelResult[] {
  const results: LabPanelResult[] = [];
  const seen = new Set<string>();
  const bestMatch = (line: string, wantSeen: boolean): { test: LabTest; index: number; length: number } | null => {
    let best: { test: LabTest; index: number; length: number } | null = null;
    COMPILED.forEach(({ test, patterns }) => {
      if (seen.has(test.key) !== wantSeen) return;
      patterns.forEach((pattern) => {
        const match = line.match(pattern);
        if (!match || match.index === undefined) return;
        if (!best || match.index < best.index || (match.index === best.index && match[0].length > best.length)) {
          best = { test, index: match.index, length: match[0].length };
        }
      });
    });
    return best;
  };
  joinWrappedNames(normalizeReportText(text).split(/\r?\n/)).flatMap(splitTypedLine).flatMap(splitSideBySide).forEach((line) => {
    const fresh = bestMatch(line, false);
    // A line naming only a test that was already read is a repeat of that test (below).
    const found = fresh || bestMatch(line, true);
    if (!found) return;
    const repeat = !fresh;
    const { test, index, length } = found;
    const rest = line.slice(index + length);
    if (/ratio/i.test(line.slice(index, index + length + 12))) return;
    if (test.key.startsWith("urine")) {
      if (repeat) return;
      const word = rest.match(QUALITATIVE);
      if (!word) return;
      const reading = qualitativeFrom(word[1]);
      seen.add(test.key);
      results.push({ key: test.key, name: test.name, value: reading.value, valueText: word[1].replace(/^./, (c) => c.toUpperCase()), unit: "", rangeText: "Negative", flag: "", status: reading.status, far: reading.far, generalRange: false, danger: false });
      return;
    }
    const valueMatch = rest.match(/^[^\d<>\n]{0,40}?\s*(?:\b0\d\s+[^\d\n]{0,12}?)?([<>]?)\s*(\d+(?:\.\d+)?)/);
    if (!valueMatch || valueMatch.index === undefined) return;
    // A number glued to letters ("S.9", "1O8") is a misread, not a result: read nothing
    // rather than a wrong value (an A1C of 9 %, or a glucose of 1 mg/dL).
    const numberAt = valueMatch.index + valueMatch[0].length - valueMatch[2].length;
    // 26 Dec 2026, from the website (13-15 Dec): also a misread letter right after the number ("45O" for 450
    // was read as 45, low, when the report says 450, high) and a decimal split by spaces ("6. 4" or "6 . 4"
    // was read as 6).
    const afterNumber = rest.slice(numberAt + valueMatch[2].length);
    if (/[A-Za-z][.,]?$/.test(rest.slice(Math.max(0, numberAt - 2), numberAt)) || /^[OoIlS|](?:\d|(?![A-Za-z]))/.test(afterNumber) || /^\s*\.\s*\d/.test(afterNumber)) return;
    // A repeat counts only when it is a plain result with a unit or range, not a goal like "<100".
    if (repeat && valueMatch[1]) return;
    // A blank result: the only number is the start of the range ("Potassium  mmol/L  3.5-5.1").
    // Read nothing rather than calling the range's low end the result.
    if (!valueMatch[1] && /^\s*(?:-|–|to)\s*\d/.test(rest.slice(numberAt + valueMatch[2].length))) return;
    const value = Number(valueMatch[2]);
    let after = rest.slice(valueMatch.index + valueMatch[0].length);
    const unitMatch = after.match(UNIT_PATTERN);
    const unit = unitMatch ? unitMatch[0].replace(/\s+/g, "") : "";
    if (unitMatch && unitMatch.index !== undefined) after = after.slice(0, unitMatch.index) + " " + after.slice(unitMatch.index + unitMatch[0].length);
    const flag = after.match(FLAG_PATTERN)?.[1] ?? "";
    after = after.replace(DATE_PATTERN, " ");
    // A misread letter touching a number of the range ("O.6-1.2" read as 6-1.2, "l2.0-15.5" read as
    // 2.0-15.5) makes the range unsure, so nothing is read rather than a wrong in/out-of-range answer.
    if (OCR_GLUED_LETTER.test(after)) return;
    const range = after.match(RANGE_PATTERN);
    if (repeat && !unit && !range) return;
    const low = range ? (range[1] !== undefined ? Number(range[1]) : range[3].startsWith(">") || range[3] === "≥" ? Number(range[4]) : null) : null;
    const high = range ? (range[2] !== undefined ? Number(range[2]) : range[3].startsWith("<") || range[3] === "≤" ? Number(range[4]) : null) : null;
    const general = range || flag ? null : generalRangeFor(test.key, line, value, unit);
    const lowUsed = general ? general.low : low;
    const highUsed = general ? general.high : high;
    const status = statusFrom(value, flag, lowUsed, highUsed, general ? general.bound : range?.[3] ?? "");
    const reading: LabPanelResult = {
      key: test.key,
      name: test.name,
      value,
      valueText: `${valueMatch[1]}${valueMatch[2]}`,
      unit,
      rangeText: general ? general.text : range ? range[0].replace(/\s+/g, " ").trim() : "",
      flag,
      status,
      far: farFrom(status, value, lowUsed, highUsed),
      generalRange: Boolean(general),
      danger: dangerFrom(test.key, value, unit, status, highUsed)
    };
    if (repeat) {
      const at = results.findIndex((item) => item.key === test.key);
      const first = results[at];
      if (at < 0 || first.value === reading.value) return;
      const keep = readingConcern(reading) > readingConcern(first) ? reading : first;
      const other = keep === first ? reading : first;
      results[at] = { ...keep, otherValueText: `${other.valueText} ${other.unit}`.trim() };
      return;
    }
    seen.add(test.key);
    results.push(reading);
  });
  return results;
}

export function labTestInfo(key: string): LabTest | undefined {
  return LAB_TESTS.find((test) => test.key === key);
}

export const LAB_PANEL_TEXT = {
  en: {
    title: "All tests on your report",
    test: "Test",
    result: "Result",
    range: "Lab range",
    status: "Status",
    meaning: "What it measures",
    noRange: "not printed",
    note: "Compared with the reference range and flags printed by your lab. Ranges differ by lab, age and sex.",
    status_within: "Within the lab's range",
    status_above: "Above the lab's range",
    status_below: "Below the lab's range",
    status_critical: "Marked critical by the lab",
    status_outside: "Marked abnormal by the lab",
    status_unknown: "No range printed",
    status_target_above: "Above the usual target",
    status_target_below: "Below the usual target"
  },
  es: {
    title: "Todas las pruebas de su informe",
    test: "Prueba",
    result: "Resultado",
    range: "Rango del laboratorio",
    status: "Estado",
    meaning: "Qué mide",
    noRange: "no impreso",
    note: "Comparado con el rango de referencia y las marcas impresas por su laboratorio. Los rangos cambian según el laboratorio, la edad y el sexo.",
    status_within: "Dentro del rango del laboratorio",
    status_above: "Por encima del rango del laboratorio",
    status_below: "Por debajo del rango del laboratorio",
    status_critical: "Marcado como crítico por el laboratorio",
    status_outside: "Marcado como anormal por el laboratorio",
    status_unknown: "Sin rango impreso",
    status_target_above: "Por encima del objetivo habitual",
    status_target_below: "Por debajo del objetivo habitual"
  }
};

// Spanish names for the translation layer: English test name -> Spanish name.
export const LAB_TEST_NAMES_ES: Record<string, string> = Object.fromEntries(LAB_TESTS.map((test) => [test.name, test.es]));
