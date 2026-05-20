import json
from flask import Blueprint, request, jsonify
from seed_data import (
    MOCK_BILL_DATA, DIMENSION_FIELDS, MEASURE_FIELDS,
    ALL_FIELDS, FIELD_MAP, FIELD_TYPE_MAP,
)
from engine.aggregator import filter_data

api_data_bp = Blueprint("api_data", __name__)

# Two semantic categories: Dimension vs Measure
FIELD_CATEGORIES = [
    {
        "name": "维度 (Dimension)",
        "type": "dimension",
        "fields": [{"name": f["name"], "type": f["type"]} for f in DIMENSION_FIELDS],
    },
    {
        "name": "度量 (Measure)",
        "type": "measure",
        "fields": [{"name": f["name"], "type": f["type"]} for f in MEASURE_FIELDS],
    },
]


@api_data_bp.route("/data/fields", methods=["GET"])
def get_fields():
    return jsonify(FIELD_CATEGORIES)


@api_data_bp.route("/data/preview", methods=["POST"])
def get_preview():
    data = request.get_json() or {}
    filter_tree = data.get("filter_tree")
    limit = data.get("limit", 20)
    filtered = filter_data(MOCK_BILL_DATA, filter_tree)
    result = filtered[:limit]
    return jsonify({"data": result, "total": len(filtered), "returned": len(result)})


@api_data_bp.route("/data/estimate", methods=["POST"])
def get_estimate():
    data = request.get_json() or {}
    filter_tree = data.get("filter_tree")
    filtered = filter_data(MOCK_BILL_DATA, filter_tree)
    return jsonify({"estimated": len(filtered), "total": len(MOCK_BILL_DATA)})


@api_data_bp.route("/data/customers", methods=["GET"])
def get_customers():
    customers = sorted(set(row["customer"] for row in MOCK_BILL_DATA))
    return jsonify(customers)


@api_data_bp.route("/data/periods", methods=["GET"])
def get_periods():
    periods = ["2026-04", "2026-03", "2026-02", "2026-01", "2025-12", "2026-Q1", "2026-Q2"]
    return jsonify(periods)


@api_data_bp.route("/data/field_meta", methods=["GET"])
def get_field_meta():
    """Return flat list of {name, key, type} for all fields."""
    return jsonify(ALL_FIELDS)
