"""Report aggregation engine for CPQ bill designer.

Shared logic used by both the preview API and the Excel exporter,
so results are always consistent.
"""

from seed_data import FIELD_MAP, FIELD_TYPE_MAP

AGG_FUNCTIONS = ["SUM", "COUNT", "AVG", "DISTINCT_COUNT", "MAX", "MIN", "DISTINCT_SUM"]

VALID_AGG_FUNCTIONS_BY_TYPE = {
    "number": ["SUM", "COUNT", "AVG", "DISTINCT_COUNT", "MAX", "MIN", "DISTINCT_SUM"],
    "string": ["COUNT", "DISTINCT_COUNT", "MAX", "MIN"],
    "date": ["COUNT", "DISTINCT_COUNT", "MAX", "MIN"],
}

AGG_LABELS = {
    "SUM": "求和",
    "COUNT": "计数",
    "AVG": "平均",
    "DISTINCT_COUNT": "去重计数",
    "MAX": "最大值",
    "MIN": "最小值",
    "DISTINCT_SUM": "去重后求和",
}


# ── Field access ──────────────────────────────────────────────

def get_field_value(row, field_name):
    """Map a display field name to the value in a data row dict."""
    key = FIELD_MAP.get(field_name, field_name)
    return row.get(key)


# ── Aggregation functions ─────────────────────────────────────

def apply_aggregation(func, values):
    """Apply an aggregation function to a list of values."""
    cleaned = [v for v in values if v is not None and v != ""]

    if func == "COUNT":
        return len(cleaned)
    if func == "DISTINCT_COUNT":
        return len(set(str(v) for v in cleaned))

    if not cleaned:
        return None if func in ("MAX", "MIN") else 0

    if func == "SUM":
        return sum(float(v) for v in cleaned)
    if func == "AVG":
        return sum(float(v) for v in cleaned) / len(cleaned)
    if func == "MAX":
        return max(cleaned, key=lambda x: (float(x) if _is_number(x) else str(x)))
    if func == "MIN":
        return min(cleaned, key=lambda x: (float(x) if _is_number(x) else str(x)))
    if func == "DISTINCT_SUM":
        unique = set(float(v) for v in cleaned)
        return sum(unique)

    return 0


def _is_number(val):
    try:
        float(val)
        return True
    except (ValueError, TypeError):
        return False


# ── Filter engine (moved from api_bills.py) ───────────────────

def filter_data(rows, filter_tree):
    if not filter_tree:
        return rows
    results = []
    for row in rows:
        if _evaluate_group(row, filter_tree):
            results.append(row)
    return results


def _evaluate_group(row, group):
    logic = group.get("logic", "AND")
    conditions = group.get("conditions", [])
    sub_groups = group.get("groups", [])

    results = []
    for cond in conditions:
        results.append(_evaluate_condition(row, cond))
    for sg in sub_groups:
        results.append(_evaluate_group(row, sg))

    if not results:
        return True
    if logic == "AND":
        return all(results)
    return any(results)


def _evaluate_condition(row, cond):
    field = cond.get("field", "")
    op = cond.get("op", "等于")
    val = str(cond.get("val", "")).strip()
    row_val = get_field_value(row, field)
    row_val_str = str(row_val) if row_val is not None else ""

    if op == "等于":
        return row_val_str == val
    elif op == "不等于":
        return row_val_str != val
    elif op == "包含":
        return val in row_val_str
    elif op == "不包含":
        return val not in row_val_str
    elif op == "为空":
        return row_val_str in ("", "0", "None")
    elif op == "不为空":
        return row_val_str not in ("", "0", "None")
    elif op in ("大于", "大于等于", "小于", "小于等于"):
        try:
            rv = float(row_val_str)
            cv = float(val)
        except (ValueError, TypeError):
            return False
        if op == "大于":
            return rv > cv
        if op == "大于等于":
            return rv >= cv
        if op == "小于":
            return rv < cv
        if op == "小于等于":
            return rv <= cv
    elif op == "开头是":
        return row_val_str.startswith(val)
    elif op == "结尾是":
        return row_val_str.endswith(val)
    return True


# ── Sort ──────────────────────────────────────────────────────

def _apply_sort(rows, sort_configs):
    if not sort_configs:
        return rows
    result = list(rows)
    for sc in reversed(sort_configs):
        field = sc.get("field", "")
        reverse = "降序" in sc.get("dir", "")
        key_func = lambda r, f=field: (_to_sort_key(get_field_value(r, f)))
        result.sort(key=key_func, reverse=reverse)
    return result


def _to_sort_key(val):
    try:
        return (0, float(val), "")
    except (ValueError, TypeError):
        return (1, 0, str(val))


# ── Report processors ─────────────────────────────────────────

def process_list_report(rows, row_fields, sort_configs=None):
    """Return flat tabular data for list report."""
    filtered = _apply_sort(rows, sort_configs or [])
    result_rows = []
    for row in filtered:
        result_rows.append([get_field_value(row, f) for f in row_fields])
    return {
        "type": "list",
        "columns": row_fields,
        "rows": result_rows,
        "total_rows": len(filtered),
    }


def process_group_report(rows, row_fields, value_fields, sort_configs=None):
    """Multi-level grouped report with subtotals and grand total."""
    filtered = _apply_sort(rows, sort_configs or [])
    groups = _build_group_tree(filtered, row_fields, value_fields, 0)
    grand_total = _calc_subtotal_for_rows(filtered, value_fields)

    return {
        "type": "group",
        "group_fields": row_fields,
        "value_fields": value_fields,
        "groups": groups,
        "grand_total": grand_total,
        "total_rows": len(filtered),
    }


def _build_group_tree(rows, group_fields, value_fields, level):
    """Recursively build a group tree for the given level, with subtotals.

    Rows only appear at leaf groups (last level or no further grouping).
    Non-leaf groups aggregate their children's subtotals.
    """
    if level >= len(group_fields):
        return []

    gf = group_fields[level]
    buckets = {}
    for row in rows:
        key = str(get_field_value(row, gf) or "(空)")
        buckets.setdefault(key, []).append(row)

    groups = []
    for key in sorted(buckets):
        bucket_rows = buckets[key]
        children = _build_group_tree(bucket_rows, group_fields, value_fields, level + 1)
        is_leaf = len(children) == 0
        # Only leaf groups carry detail rows; parents aggregate from children
        display_rows = bucket_rows if is_leaf else []
        # Subtotal = self rows aggregate if leaf, else sum of children subtotals
        if is_leaf:
            subtotal = _calc_subtotal_for_rows(bucket_rows, value_fields)
        else:
            subtotal = {}
            for vf in value_fields:
                subtotal[vf["field"]] = sum(
                    c["subtotal"].get(vf["field"], 0) for c in children
                )
        groups.append({
            "level": level,
            "key": key,
            "rows": display_rows,
            "children": children,
            "subtotal": subtotal,
        })

    return groups


def _calc_subtotal_for_rows(rows, value_fields):
    subtotal = {}
    for vf in value_fields:
        vals = [get_field_value(r, vf["field"]) for r in rows]
        subtotal[vf["field"]] = apply_aggregation(vf.get("agg", "SUM"), vals)
    return subtotal


def process_cross_report(rows, row_fields, col_fields, value_fields, sort_configs=None):
    """Cross-tab / pivot report."""
    filtered = _apply_sort(rows, sort_configs or [])

    row_field = row_fields[0] if row_fields else ""
    col_field = col_fields[0] if col_fields else ""
    vf = value_fields[0] if value_fields else {"field": "合计 (Total)", "agg": "SUM"}

    row_values = sorted(set(str(get_field_value(r, row_field) or "(空)") for r in filtered))
    col_values = sorted(set(str(get_field_value(r, col_field) or "(空)") for r in filtered))

    matrix = {}
    row_totals = {}
    col_totals = {cv: 0 for cv in col_values}
    grand_total = 0

    for rv in row_values:
        matrix[rv] = {}
        row_total = 0
        for cv in col_values:
            cell_rows = [r for r in filtered
                         if str(get_field_value(r, row_field) or "(空)") == rv
                         and str(get_field_value(r, col_field) or "(空)") == cv]
            vals = [get_field_value(r, vf["field"]) for r in cell_rows]
            cell_val = apply_aggregation(vf.get("agg", "SUM"), vals)
            matrix[rv][cv] = cell_val
            row_total += (cell_val or 0)
            col_totals[cv] += (cell_val or 0)
        row_totals[rv] = row_total
        grand_total += row_total

    return {
        "type": "cross",
        "row_field": row_field,
        "col_field": col_field,
        "value_field": vf,
        "row_values": row_values,
        "col_values": col_values,
        "matrix": matrix,
        "row_totals": row_totals,
        "col_totals": col_totals,
        "grand_total": grand_total,
    }
