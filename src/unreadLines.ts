// Lines a person must check on their own report, because FollowThrough Health did not read them.
// Ported from the website (script.js, 1-25 Dec 2026) so the app never says "within the lab's ranges"
// while a line it could not read is hidden. Lines are quoted word for word: nothing is interpreted,
// scored or counted, and no rule, threshold or urgency changes.
import { COMPILED, COMPILED_GLOBAL, DATE_PATTERN, LabPanelResult, OCR_GLUED_LETTER, UNIT_PATTERN, normalizeReportText, readLabPanel, splitSideBySide } from "./labPanel";

// A result on a test FollowThrough Health does not explain ("Hepatitis C Antibody Reactive").
const UNREAD_FLAG_WORD = /(?<![a-z])(?<!non[\s-])(?<!not\s)(?<!no\s)(reactive|positive|detected|abnormal)(?![a-z])/i;
// A line shaped like a lab result (a name, a number, then a range or a high/low/critical word) on a
// test it does not know, for example "Potasio 6,9 mmol/L 3,5-5,1 CRITICO". A one-letter name counts.
const UNREAD_RESULT_LINE = /^[A-Za-zÀ-ÿ][^\d\n]{0,40}?[\s:]\s*[<>]?\d+(?:[.,]\d+)?\b(?=.*(?:(?<![\d.,/-])\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?(?![\d.,/]|\s*[-–]\s*\d)|[<>]\s*\d|(?<![a-z])(?:high|low|alto|alta|bajo|baja|critical|cr[ií]tico|cr[ií]tica|anormal|abnormal|[HL]{1,2}\*?)(?![a-z])))/i;
// A known test printed with no result ("Potassium PENDING").
const NO_RESULT_WORD = /(?<![a-z])(?:pending|n\/a|not reported|unable to report|see (?:note|comment)|cancell?ed|hemoly[sz]ed|haemoly[sz]ed|insufficient|QNS|TNP|not performed|to follow)(?![a-z])/i;
const KNOWN_LINE_RANGE = /(?<![\d.,/-])\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?(?![\d.,/]|\s*[-–]\s*\d)/g;
const UNIT_ANYWHERE = new RegExp(UNIT_PATTERN.source, "gi");
// Own non-global copies: testing the shared global patterns would move their lastIndex.
const KNOWN_NAME_PATTERNS = COMPILED_GLOBAL.map((pattern) => new RegExp(pattern.source, "i"));

const lines = (text: string) => String(text || "").split("\n").map((line) => line.trim());

export function unreadFlaggedLines(text: string): string[] {
  return lines(text).filter((line) => {
    // A digit misread inside a word ("P0tassium") is looked at as letters, so the line's shape is seen.
    const shape = line.replace(/(?<=[A-Za-z])[01](?=[A-Za-z])/g, "o");
    if (!line || line.length > 160 || !(UNREAD_FLAG_WORD.test(shape) || UNREAD_RESULT_LINE.test(shape))) return false;
    return !KNOWN_NAME_PATTERNS.some((pattern) => pattern.test(line));
  }).slice(0, 5);
}

export function noResultLines(text: string): string[] {
  return lines(text).filter((line) => {
    if (!line || line.length > 160) return false;
    const word = line.match(NO_RESULT_WORD);
    if (!word || word.index === undefined) return false;
    const names = KNOWN_NAME_PATTERNS.map((pattern) => line.match(pattern)).filter((m): m is RegExpMatchArray => !!m && (m.index ?? 0) < (word.index ?? 0));
    if (!names.length) return false;
    const nameEnd = Math.max(...names.map((m) => (m.index ?? 0) + m[0].length));
    return !/\d/.test(line.slice(nameEnd, word.index));
  }).slice(0, 5);
}

// A known test's name, a blank line, then a result line with a range: both lines are listed when that
// value was not read.
function namedAcrossBlankLines(all: string[], panelResults: LabPanelResult[]): string[] {
  const found: string[] = [];
  all.forEach((line, i) => {
    if (!line || line.length > 60 || /\d/.test(line) || all[i + 1] !== "") return;
    const plain = normalizeReportText(line);
    const named = COMPILED.flatMap(({ test, patterns }) => (patterns.some((pattern) => pattern.test(plain)) ? [test.key] : []));
    if (!named.length) return;
    let j = i + 1;
    while (j < all.length && all[j] === "" && j - i <= 3) j += 1;
    const label = all[j] && !/\d/.test(all[j]) && all[j].length <= 20 && all[j + 1] && /^[<>]?\d/.test(all[j + 1]) ? all[j] : null;
    const next = label ? all[j + 1] : all[j] || "";
    if (!/^[<>]?\d/.test(next) || !normalizeReportText(next).match(KNOWN_LINE_RANGE)) return;
    const value = Number((normalizeReportText(next).match(/^[<>]?(\d+(?:\.\d+)?)/) || [])[1]);
    if (panelResults.some((item) => named.includes(item.key) && item.value === value)) return;
    found.push(line, ...(label ? [label] : []), next);
  });
  return found;
}

// A known test on a line shaped like a result that still could not be read ("Potassium 3.5-5.1 6.9",
// range first), or a known test with a range and no result that was not read anywhere on the report.
// Each test printed side by side is checked on its own.
export function unreadKnownLines(text: string, panelResults: LabPanelResult[] = readLabPanel(text)): string[] {
  const read = new Set(panelResults.map((item) => item.key));
  const all = lines(text);
  const acrossBlank = namedAcrossBlankLines(all, panelResults);
  return [...new Set([...all.filter((line) => line && line.length <= 160 && splitSideBySide(normalizeReportText(line)).some((part) => {
    const named = COMPILED.flatMap(({ test, patterns }) => patterns.map((pattern) => part.match(pattern)).filter((m): m is RegExpMatchArray => !!m).map((match) => ({ key: test.key, match })));
    if (!named.length) return false;
    const rest = part.slice(Math.max(...named.map(({ match }) => (match.index ?? 0) + match[0].length)));
    if (OCR_GLUED_LETTER.test(rest.replace(DATE_PATTERN, " ")) || /\d\s*\.\s+\d|\d\s+\.\s*\d/.test(rest)) return readLabPanel(part).length === 0;
    if (!rest.match(KNOWN_LINE_RANGE)) return false;
    const leftover = rest.replace(KNOWN_LINE_RANGE, " ").replace(DATE_PATTERN, " ");
    if (/(?<![\w.,/:-])\d+(?:\.\d+)?(?![\w.,/:])/.test(leftover)) return readLabPanel(part).length === 0;
    if (/\d/.test(leftover.replace(UNIT_ANYWHERE, " ")) || NO_RESULT_WORD.test(line)) return false;
    return named.every(({ key }) => !read.has(key));
  })), ...acrossBlank])].slice(0, 5);
}

// Wording copied from the website (English and Spanish), unchanged.
export const UNREAD_TEXT = {
  en: {
    knownTitle: (n: number) => (n === 1 ? "The result on one line could not be read" : `The results on ${n} lines could not be read`),
    knownBody: "Your report prints this test in a way FollowThrough Health could not read, so it is not included in the summary. Find it on your original report and ask your doctor what it means.",
    flaggedTitle: (n: number) => (n === 1 ? "One line on your report was not read" : `${n} lines on your report were not read`),
    flaggedBody: "FollowThrough Health does not explain this test, so it is not included in the summary. Find it on your original report and ask your doctor what it means.",
    noResultTitle: (n: number) => (n === 1 ? "One test on your report has no result" : `${n} tests on your report have no result`),
    noResultBody: "The report lists this test without a result (for example pending or not reported), so it is not included in the summary. Ask the lab or your doctor when the result will be ready.",
  },
  es: {
    knownTitle: (n: number) => (n === 1 ? "No se pudo leer el resultado de una línea" : `No se pudieron leer los resultados de ${n} líneas`),
    knownBody: "El informe imprime esta prueba de una forma que FollowThrough Health no pudo leer, así que no está incluida en el resumen. Búsquela en su informe original y pregunte a su médico qué significa.",
    flaggedTitle: (n: number) => (n === 1 ? "Una línea de su informe no se leyó" : `${n} líneas de su informe no se leyeron`),
    flaggedBody: "FollowThrough Health no explica esta prueba, así que no está incluida en el resumen. Búsquela en su informe original y pregunte a su médico qué significa.",
    noResultTitle: (n: number) => (n === 1 ? "Una prueba de su informe no tiene resultado" : `${n} pruebas de su informe no tienen resultado`),
    noResultBody: "El informe lista esta prueba sin un resultado (por ejemplo, pendiente o no informado), así que no está incluida en el resumen. Pregunte al laboratorio o a su médico cuándo estará el resultado.",
  },
};
