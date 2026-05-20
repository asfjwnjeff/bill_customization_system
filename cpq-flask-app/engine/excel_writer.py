"""Excel file generator using openpyxl.

Generates .xlsx files for list / group / cross report types,
applying style configuration from the designer's style panel.
"""

import datetime
from openpyxl import Workbook
from openpyxl.styles import (
    Font, PatternFill, Alignment, Border, Side, numbers,
)
from openpyxl.utils import get_column_letter

# ── Style helpers ─────────────────────────────────────────────

def _hex_to_rgb(hex_color):
    hex_color = hex_color.lstrip("#")
    return tuple(int(hex_color[i:i+2], 16) for i in (0, 2, 4))


def _get_header_fill(style):
    bg = style.get("headerBg", "#1a2fff")
    try:
        return PatternFill(start_color=bg.lstrip("#"), end_color=bg.lstrip("#"), fill_type="solid")
    except Exception:
        return PatternFill(start_color="1a2fff", end_color="1a2fff", fill_type="solid")


def _get_header_font(style):
    return Font(
        name=style.get("headerFont", "微软雅黑"),
        size=int((style.get("headerSize", "12pt")).replace("pt", "")),
        bold=style.get("headerBold", True),
        color="FFFFFF",
    )


def _get_body_font(style):
    return Font(
        name=style.get("bodyFont", "微软雅黑"),
        size=int((style.get("bodySize", "10pt")).replace("pt", "")),
    )


def _get_subtotal_font(style):
    bold = style.get("totalBold", True)
    return Font(
        name=style.get("bodyFont", "微软雅黑"),
        size=int((style.get("bodySize", "10pt")).replace("pt", "")),
        bold=bold,
    )


def _get_grand_total_font(style):
    return Font(
        name=style.get("bodyFont", "微软雅黑"),
        size=int((style.get("bodySize", "10pt")).replace("pt", "")),
        bold=True,
    )


def _get_number_format(style):
    fmt = style.get("numFormat", "千分位+2位小数")
    if "0位" in fmt:
        return '#,##0'
    return '#,##0.00'


def _get_date_format(style):
    fmt = style.get("dateFormat", "YYYY-MM-DD")
    mapping = {
        "YYYY-MM-DD": "YYYY-MM-DD",
        "YYYY/MM/DD": "YYYY/MM/DD",
        "YYYY年MM月DD日": 'YYYY"年"MM"月"DD"日"',
    }
    return mapping.get(fmt, "YYYY-MM-DD")


def _get_null_display(style):
    return style.get("nullVal", "-")


def _get_zebra_fill(style, row_idx):
    zebra = style.get("zebra", "浅灰条纹")
    if zebra == "无":
        return None
    if row_idx % 2 == 1:
        if "浅蓝" in zebra:
            return PatternFill(start_color="F0F4FF", end_color="F0F4FF", fill_type="solid")
        return PatternFill(start_color="F8F9FC", end_color="F8F9FC", fill_type="solid")
    return None


def _get_grid_border(style):
    grid = style.get("grid", "全部")
    thin = Side(style="thin", color="E2E7F0")
    no_side = Side(border_style=None)

    if grid == "全部":
        return Border(left=thin, right=thin, top=thin, bottom=thin)
    elif grid == "仅水平":
        return Border(top=thin, bottom=thin)
    elif grid == "仅垂直":
        return Border(left=thin, right=thin)
    return Border()


def _auto_width(ws, min_width=10, max_width=40):
    for col_cells in ws.columns:
        col_letter = get_column_letter(col_cells[0].column)
        max_len = 0
        for cell in col_cells:
            if cell.value:
                lines = str(cell.value).split("\n")
                for line in lines:
                    length = sum(2 if ord(c) > 127 else 1 for c in line)
                    max_len = max(max_len, length)
        ws.column_dimensions[col_letter].width = min(max(max_len + 2, min_width), max_width)


def _format_value(val, style):
    """Format a value based on style config."""
    null_display = _get_null_display(style)
    if val is None or val == "":
        return null_display
    if isinstance(val, (int, float)):
        return val
    if isinstance(val, datetime.date):
        return val.strftime(_get_date_format(style).replace("YYYY", "%Y").replace("MM", "%m").replace("DD", "%d"))
    return str(val)


# ── Report generators ─────────────────────────────────────────

def generate_excel(report_type, report_data, style_config, title, output):
    wb = Workbook()
    ws = wb.active
    ws.title = title[:31]  # sheet name max 31 chars

    if report_type == "list":
        _write_list_report(ws, report_data, style_config)
    elif report_type == "cross":
        _write_cross_report(ws, report_data, style_config)
    else:
        _write_group_report(ws, report_data, style_config)

    # Freeze panes
    if style_config.get("freeze", True):
        if report_type == "cross":
            ws.freeze_panes = ws.cell(row=3, column=3)
        else:
            ws.freeze_panes = ws.cell(row=2, column=1)

    # Page header
    page_header = style_config.get("pageHeader", "")
    if page_header:
        ws.insert_rows(1)
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ws.max_column)
        c = ws.cell(row=1, column=1, value=page_header)
        c.font = Font(name="微软雅黑", size=9, italic=True, color="909AAF")
        c.alignment = Alignment(horizontal="center")

    _auto_width(ws)
    wb.save(output)


def _write_list_report(ws, data, style):
    columns = data.get("columns", [])
    rows = data.get("rows", [])
    hdr_font = _get_header_font(style)
    hdr_fill = _get_header_fill(style)
    body_font = _get_body_font(style)
    num_fmt = _get_number_format(style)
    date_fmt = _get_date_format(style)
    grid_border = _get_grid_border(style)
    null_display = _get_null_display(style)

    # Header row
    for ci, col_name in enumerate(columns, 1):
        c = ws.cell(row=1, column=ci, value=col_name)
        c.font = hdr_font
        c.fill = hdr_fill
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = grid_border

    # Data rows
    for ri, row in enumerate(rows, 2):
        for ci, val in enumerate(row, 1):
            c = ws.cell(row=ri, column=ci)
            val_to_write = val if val is not None else null_display
            c.value = val_to_write
            c.font = body_font
            c.border = grid_border
            if isinstance(val, (int, float)):
                c.number_format = num_fmt
                c.alignment = Alignment(horizontal="right")
            elif isinstance(val, str) and _is_date_str(val):
                c.number_format = date_fmt
            zebra_fill = _get_zebra_fill(style, ri)
            if zebra_fill:
                c.fill = zebra_fill


def _write_group_report(ws, data, style):
    """Write a multi-level grouped report with merged cells and subtotals."""
    group_fields = data.get("group_fields", [])
    value_fields = data.get("value_fields", [])
    groups = data.get("groups", [])
    grand_total = data.get("grand_total", {})
    hdr_font = _get_header_font(style)
    hdr_fill = _get_header_fill(style)
    body_font = _get_body_font(style)
    subtotal_font = _get_subtotal_font(style)
    grand_font = _get_grand_total_font(style)
    num_fmt = _get_number_format(style)
    grid_border = _get_grid_border(style)
    null_display = _get_null_display(style)

    # All display columns
    all_cols = list(group_fields) + [f"{vf['field']}({vf['agg']})" for vf in value_fields]
    num_group_cols = len(group_fields)

    # Header
    for ci, col_name in enumerate(all_cols, 1):
        c = ws.cell(row=1, column=ci, value=col_name)
        c.font = hdr_font
        c.fill = hdr_fill
        c.alignment = Alignment(horizontal="center", vertical="center")
        c.border = grid_border

    row = 2  # current Excel row
    row = _write_group_rows(ws, groups, value_fields, style, row,
                            num_group_cols, num_fmt, grid_border,
                            body_font, subtotal_font, null_display, [])

    # Grand total
    gt_fill = PatternFill(start_color="E8EBFF", end_color="E8EBFF", fill_type="solid")
    c = ws.cell(row=row, column=1, value="总计")
    c.font = grand_font
    c.fill = gt_fill
    c.border = grid_border
    if num_group_cols > 1:
        ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=num_group_cols)
    for ci in range(num_group_cols + 1, num_group_cols + len(value_fields) + 1):
        vf = value_fields[ci - num_group_cols - 1]
        val = grand_total.get(vf["field"], 0)
        c = ws.cell(row=row, column=ci)
        c.value = val if val is not None else null_display
        c.font = grand_font
        c.fill = gt_fill
        c.number_format = num_fmt
        c.alignment = Alignment(horizontal="right")
        c.border = grid_border


def _write_group_rows(ws, groups, value_fields, style, start_row,
                      num_group_cols, num_fmt, grid_border,
                      body_font, subtotal_font, null_display, ancestor_keys):
    """Write detail rows and recurse into subgroups.

    ancestor_keys: list of group keys from parent levels, so each group
    knows what to display in columns before its own level.
    """
    from seed_data import FIELD_MAP

    row = start_row
    for g in groups:
        level = g.get("level", 0)
        rows = g.get("rows", [])
        children = g.get("children", [])
        subtotal = g.get("subtotal", {})

        # Build key chain: ancestor keys up to parent level + this group's key
        my_keys = ancestor_keys[:level] if len(ancestor_keys) >= level else list(ancestor_keys)
        if level >= len(my_keys):
            my_keys.append(g["key"])
        else:
            my_keys[level] = g["key"]

        # Write detail rows (only at leaf level)
        for ri, data_row in enumerate(rows):
            for ci in range(1, num_group_cols + 1):
                # Column index matches group field level
                col_level = ci - 1
                if col_level < len(my_keys):
                    val = my_keys[col_level] if ri == 0 and col_level == level else (
                        "" if col_level >= level else ""
                    )
                    # For ancestor columns (col_level < level), show key only on first row
                    if col_level < level:
                        val = my_keys[col_level] if ri == 0 else ""
                    elif col_level == level:
                        val = g["key"] if ri == 0 else ""
                else:
                    val = ""

                c = ws.cell(row=row, column=ci)
                c.value = val
                c.font = body_font
                c.border = grid_border
                zf = _get_zebra_fill(style, row)
                if zf:
                    c.fill = zf

            # Value columns
            for vi, vf in enumerate(value_fields):
                key = FIELD_MAP.get(vf["field"], vf["field"])
                raw_val = data_row.get(key)
                ci = num_group_cols + vi + 1
                c = ws.cell(row=row, column=ci)
                c.value = raw_val if raw_val is not None else null_display
                c.font = body_font
                c.border = grid_border
                if isinstance(raw_val, (int, float)):
                    c.number_format = num_fmt
                    c.alignment = Alignment(horizontal="right")
                zf = _get_zebra_fill(style, row)
                if zf:
                    c.fill = zf

            row += 1

        # Recurse into children
        if children:
            row = _write_group_rows(ws, children, value_fields, style, row,
                                    num_group_cols, num_fmt, grid_border,
                                    body_font, subtotal_font, null_display, my_keys)

        # Subtotal row
        _write_subtotal_row(ws, row, g, value_fields, num_group_cols,
                           num_fmt, grid_border, subtotal_font, null_display)
        row += 1

    return row


def _write_subtotal_row(ws, row, group, value_fields, num_group_cols,
                        num_fmt, grid_border, font, null_display):
    level = group.get("level", 0)
    fill = PatternFill(start_color="F4F5FA", end_color="F4F5FA", fill_type="solid")

    label = f"{group['key']} 小计"
    c = ws.cell(row=row, column=level + 1, value=label)
    c.font = font
    c.fill = fill
    c.border = grid_border

    # Merge empty cells in group columns before the label
    if level > 0:
        for mc in range(1, level + 1):
            c2 = ws.cell(row=row, column=mc)
            c2.fill = fill
            c2.border = grid_border

    # Value columns with subtotal
    subtotal = group.get("subtotal", {})
    for vi, vf in enumerate(value_fields):
        ci = num_group_cols + vi + 1
        val = subtotal.get(vf["field"], 0)
        c = ws.cell(row=row, column=ci)
        c.value = val if val is not None else null_display
        c.font = font
        c.fill = fill
        c.number_format = num_fmt
        c.alignment = Alignment(horizontal="right")
        c.border = grid_border


def _write_cross_report(ws, data, style):
    """Write a cross-tab / pivot table."""
    row_field = data.get("row_field", "")
    col_field = data.get("col_field", "")
    row_values = data.get("row_values", [])
    col_values = data.get("col_values", [])
    matrix = data.get("matrix", {})
    row_totals = data.get("row_totals", {})
    col_totals = data.get("col_totals", {})
    grand_total = data.get("grand_total", 0)

    hdr_font = _get_header_font(style)
    hdr_fill = _get_header_fill(style)
    body_font = _get_body_font(style)
    grand_font = _get_grand_total_font(style)
    num_fmt = _get_number_format(style)
    grid_border = _get_grid_border(style)
    null_display = _get_null_display(style)

    # Row 1: top-left corner + column headers
    c = ws.cell(row=1, column=1, value=f"{row_field} \\ {col_field}")
    c.font = hdr_font
    c.fill = hdr_fill
    c.alignment = Alignment(horizontal="center")
    c.border = grid_border

    for ci, cv in enumerate(col_values, 2):
        c = ws.cell(row=1, column=ci, value=cv)
        c.font = hdr_font
        c.fill = hdr_fill
        c.alignment = Alignment(horizontal="center")
        c.border = grid_border

    # "合计" column header
    c = ws.cell(row=1, column=len(col_values) + 2, value="合计")
    c.font = hdr_font
    c.fill = hdr_fill
    c.alignment = Alignment(horizontal="center")
    c.border = grid_border

    total_col = len(col_values) + 2

    # Data rows
    for ri, rv in enumerate(row_values, 2):
        c = ws.cell(row=ri, column=1, value=rv)
        c.font = body_font
        c.border = grid_border

        for ci, cv in enumerate(col_values, 2):
            val = matrix.get(rv, {}).get(cv, 0)
            c = ws.cell(row=ri, column=ci)
            c.value = val if val is not None else null_display
            c.font = body_font
            c.number_format = num_fmt
            c.alignment = Alignment(horizontal="right")
            c.border = grid_border

        # Row total
        rt = row_totals.get(rv, 0)
        c = ws.cell(row=ri, column=total_col)
        c.value = rt if rt is not None else null_display
        c.font = Font(name=style.get("bodyFont", "微软雅黑"),
                      size=int((style.get("bodySize", "10pt")).replace("pt", "")),
                      bold=True)
        c.number_format = num_fmt
        c.alignment = Alignment(horizontal="right")
        c.border = grid_border

    # Column totals row
    ct_row = len(row_values) + 2
    gt_fill = PatternFill(start_color="E8EBFF", end_color="E8EBFF", fill_type="solid")

    c = ws.cell(row=ct_row, column=1, value="合计")
    c.font = grand_font
    c.fill = gt_fill
    c.border = grid_border

    for ci, cv in enumerate(col_values, 2):
        val = col_totals.get(cv, 0)
        c = ws.cell(row=ct_row, column=ci)
        c.value = val if val is not None else null_display
        c.font = grand_font
        c.fill = gt_fill
        c.number_format = num_fmt
        c.alignment = Alignment(horizontal="right")
        c.border = grid_border

    # Grand total
    c = ws.cell(row=ct_row, column=total_col)
    c.value = grand_total if grand_total is not None else null_display
    c.font = grand_font
    c.fill = gt_fill
    c.number_format = num_fmt
    c.alignment = Alignment(horizontal="right")
    c.border = grid_border


def _is_date_str(val):
    if not isinstance(val, str):
        return False
    if len(val) == 10 and val[4] == "-" and val[7] == "-":
        try:
            datetime.date.fromisoformat(val)
            return True
        except ValueError:
            pass
    return False
