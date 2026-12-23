import { strToU8, zipSync } from "fflate";
import { googleUrl, STATUSES, webStatus, type Lead, type SavedLead } from "./types";

type Row = Lead & Partial<SavedLead>;
const COLUMNS: [label: string, width: number, value: (l: Row) => string][] = [
  ["Business name", 34, (l) => l.name],
  ["Type", 24, (l) => l.category],
  ["Phone", 17, (l) => l.phone],
  ["Email", 32, (l) => l.email],
  ["Social page", 42, (l) => l.social],
  ["Address", 32, (l) => l.address],
  ["City", 18, (l) => l.city],
  ["State", 7, (l) => l.state],
  ["ZIP", 9, (l) => l.zip],
  ["Website status", 18, webStatus],
  ["Google it", 14, googleUrl],
  ["Status", 15, (l) => STATUSES[l.status ?? "new"]],
  ["Notes", 34, (l) => l.notes ?? ""],
];
const LINKS = new Set(["Social page", "Google it"]);

/** One line, with characters that XML doesn't allow removed. */
// eslint-disable-next-line no-control-regex
const clean = (s: string) => s.replace(/\s+/g, " ").replace(/[\u0000-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "").trim();
const xml = (s: string) => clean(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const letter = (i: number) => String.fromCharCode(65 + i);

/**
 * A plain Excel file. Every cell is stored as text, so a business name starting
 * with "=" can never run as a formula.
 */
export function toXlsx(leads: Row[]): Uint8Array {
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006";
  const cell = (ref: string, text: string, style: number) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t>${xml(text)}</t></is></c>`;

  const links: string[] = [];
  const rows = leads.map((lead, r) => {
    const cells = COLUMNS.map(([label, , value], c) => {
      const text = value(lead);
      if (!text) return "";
      const ref = `${letter(c)}${r + 2}`;
      // Excel allows 65,530 links in a sheet, and two columns have them.
      if (!LINKS.has(label) || !/^https?:\/\//.test(text) || r >= 30_000) return cell(ref, text, 0);
      links.push(text);
      return cell(ref, label === "Google it" ? "Search" : text, 2).replace("<c ", `<c data-link="${links.length}" `);
    });
    return `<row r="${r + 2}">${cells.join("")}</row>`;
  }).join("");
  const refs: string[] = [];
  const body = rows.replace(/<c data-link="(\d+)" r="(\w+)"/g, (_, id, ref) => {
    refs.push(`<hyperlink ref="${ref}" r:id="rId${id}"/>`);
    return `<c r="${ref}"`;
  });
  const last = letter(COLUMNS.length - 1);
  const sheet = `${head}<worksheet xmlns="${main}" xmlns:r="${rel}">`
    + '<sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'
    + `<cols>${COLUMNS.map(([, w], i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    + `<sheetData><row r="1">${COLUMNS.map(([label], c) => cell(`${letter(c)}1`, label, 1)).join("")}</row>${body}</sheetData>`
    + `<autoFilter ref="A1:${last}${leads.length + 1}"/>${refs.length ? `<hyperlinks>${refs.join("")}</hyperlinks>` : ""}</worksheet>`;
  const styles = `${head}<styleSheet xmlns="${main}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>`
    + '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font></fonts>'
    + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4D3A"/></patternFill></fill></fills>'
    + '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>';
  const files: Record<string, string> = {
    "[Content_Types].xml": `${head}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${head}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Leads" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${head}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": sheet,
    "xl/worksheets/_rels/sheet1.xml.rels": `${head}<Relationships xmlns="${pkg}/relationships">${links.map((u, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/hyperlink" Target="${xml(u)}" TargetMode="External"/>`).join("")}</Relationships>`,
    "xl/styles.xml": styles,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])), { level: 6 });
}

/** CSV, or tab-separated text that pastes straight into Google Sheets. */
export function toText(leads: Row[], delimiter: "," | "\t") {
  const field = (raw: string) => {
    let s = clean(raw);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return /["\n,\t]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const lines = [COLUMNS.map(([label]) => label), ...leads.map((l) => COLUMNS.map(([, , value]) => value(l)))];
  return lines.map((cells) => cells.map(field).join(delimiter)).join("\n") + "\n";
}
