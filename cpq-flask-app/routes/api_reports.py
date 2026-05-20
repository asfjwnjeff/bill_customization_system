import json
from io import BytesIO
from flask import Blueprint, request, jsonify, send_file
from models import db, Bill
from seed_data import MOCK_BILL_DATA
from engine.aggregator import (
    filter_data, process_list_report, process_group_report, process_cross_report,
)
from engine.excel_writer import generate_excel

api_reports_bp = Blueprint("api_reports", __name__)


@api_reports_bp.route("/reports/preview", methods=["POST"])
def preview_report():
    """Generate structured report data for front-end preview."""
    data = request.get_json() or {}
    report_type = data.get("report_type", "list")
    row_fields = data.get("row_fields", [])
    col_fields = data.get("col_fields", [])
    value_fields = data.get("value_fields", [])
    filter_tree = data.get("filter_tree")
    sort_configs = data.get("sort_configs", [])
    limit = data.get("limit", 20)

    filtered = filter_data(MOCK_BILL_DATA, filter_tree)

    if report_type == "list":
        result = process_list_report(filtered, row_fields, sort_configs)
    elif report_type == "cross":
        result = process_cross_report(filtered, row_fields, col_fields, value_fields, sort_configs)
    else:
        # group (default)
        result = process_group_report(filtered, row_fields, value_fields, sort_configs)

    # Apply sample limit for preview
    if report_type == "list":
        result["rows"] = result["rows"][:limit]
    elif report_type == "group":
        _limit_group_rows(result["groups"], limit)
    # cross reports are already summarized – no row limit needed

    result["sample_mode"] = True
    result["sample_limit"] = limit
    return jsonify(result)


def _limit_group_rows(groups, limit):
    """Truncate rows inside nested groups to keep previews small."""
    count = 0
    for g in groups:
        g["rows"] = g["rows"][:max(limit // max(len(groups), 1), 5)]
        if g["children"]:
            _limit_group_rows(g["children"], limit)


@api_reports_bp.route("/bills/<int:bill_id>/export", methods=["GET"])
def export_bill(bill_id):
    """Generate and download a real Excel file for the bill."""
    bill = db.session.get(Bill, bill_id)
    if not bill:
        return jsonify({"error": "账单不存在"}), 404

    export_format = request.args.get("format", "xlsx")

    # Reconstruct the template config from bill's config_snapshot
    config = {}
    if bill.config_snapshot:
        try:
            config = json.loads(bill.config_snapshot)
        except json.JSONDecodeError:
            pass

    row_fields = config.get("row_fields", [])
    col_fields = config.get("col_fields", [])
    value_fields = config.get("value_fields", [])
    filter_tree = config.get("filter_tree")
    sort_configs = config.get("sort_configs", [])
    style_config = config.get("style_config", {})
    report_type = bill.report_type

    # Process full dataset
    filtered = filter_data(MOCK_BILL_DATA, filter_tree)

    if report_type == "list":
        report_data = process_list_report(filtered, row_fields, sort_configs)
    elif report_type == "cross":
        report_data = process_cross_report(filtered, row_fields, col_fields, value_fields, sort_configs)
    else:
        report_data = process_group_report(filtered, row_fields, value_fields, sort_configs)

    report_data["sample_mode"] = False

    output = BytesIO()
    generate_excel(report_type, report_data, style_config, bill.name, output)
    output.seek(0)

    bill.status = "exported"
    db.session.commit()

    filename = f"{bill.name}.xlsx"
    return send_file(
        output,
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=filename,
    )
