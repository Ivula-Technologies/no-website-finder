"""Turn leads into Excel, CSV, or text that pastes straight into Google Sheets."""
import csv
import io

from openpyxl import Workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from finder import FIELDS


def _clean(value):
    return ILLEGAL_CHARACTERS_RE.sub("", " ".join(value.split())) if isinstance(value, str) else value


def to_xlsx(leads):
    wb = Workbook()
    ws = wb.active
    ws.title = "Leads"
    ws.append([label for _, label, _ in FIELDS] + ["Contacted?", "Notes"])
    for cell in ws[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill("solid", fgColor="1F4D3A")
        cell.alignment = Alignment(vertical="center")
    ws.row_dimensions[1].height = 22
    link = Font(color="0563C1", underline="single")
    for row, lead in enumerate(leads, 2):
        for col, (field, _, _) in enumerate(FIELDS, 1):
            value = _clean(lead[field])
            if value == "":
                continue
            cell = ws.cell(row, col, "Search" if field == "search_url" else value)
            if isinstance(value, str):
                cell.data_type = "s"  # a name starting with "=" must never run as a formula
            if field == "search_url" or (field == "social" and value.startswith("http")):
                # Excel drops real hyperlinks past 65,530 a sheet; plain URLs still work.
                if row <= 30_000:
                    cell.hyperlink = value
                    cell.font = link
                else:
                    cell.value = value
            if field == "confidence":
                cell.number_format = "0%"
    for col, width in enumerate([w for *_, w in FIELDS] + [12, 30], 1):
        ws.column_dimensions[get_column_letter(col)].width = width
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def to_text(leads, delimiter):
    out = io.StringIO()
    writer = csv.writer(out, delimiter=delimiter, lineterminator="\n")
    writer.writerow([label for _, label, _ in FIELDS])
    for lead in leads:
        row = [_clean(lead[f]) for f, *_ in FIELDS]
        writer.writerow(["'" + v if isinstance(v, str) and v[:1] in tuple("=+-@") else v for v in row])
    return out.getvalue()
