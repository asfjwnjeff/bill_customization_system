import json
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from models import db, Bill, Template
from config import CURRENT_USER_ID
from seed_data import MOCK_BILL_DATA
from engine.aggregator import filter_data

api_bills_bp = Blueprint("api_bills", __name__)


@api_bills_bp.route("/bills", methods=["GET"])
def list_bills():
    query = Bill.query.filter_by(user_id=CURRENT_USER_ID)
    customer = request.args.get("customer")
    period = request.args.get("period")
    status = request.args.get("status")
    if customer:
        query = query.filter(Bill.customer == customer)
    if period:
        query = query.filter(Bill.period == period)
    if status:
        query = query.filter(Bill.status == status)
    bills = query.order_by(Bill.created_at.desc()).all()
    return jsonify([b.to_dict() for b in bills])


@api_bills_bp.route("/bills", methods=["POST"])
def create_bill():
    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "账单名称不能为空"}), 400

    customer = data.get("customer", "")
    period = data.get("period", "")
    report_type = data.get("report_type", "group")
    template_id = data.get("template_id")
    config_snapshot = json.dumps(data.get("config_snapshot")) if data.get("config_snapshot") else None

    # Calculate total amount from filtered data (sum of 含税金额)
    filtered = filter_data(MOCK_BILL_DATA, data.get("filter_tree"))
    total_amount = sum(float(r.get("amountInTax", 0)) for r in filtered)

    bill = Bill(
        name=data["name"],
        customer=customer,
        period=period,
        report_type=report_type,
        total_amount=total_amount,
        template_id=template_id,
        config_snapshot=config_snapshot,
        user_id=CURRENT_USER_ID,
        status="generated",
    )
    db.session.add(bill)
    db.session.commit()
    return jsonify(bill.to_dict()), 201


@api_bills_bp.route("/bills/<int:bill_id>", methods=["DELETE"])
def delete_bill(bill_id):
    bill = db.session.get(Bill, bill_id)
    if not bill:
        return jsonify({"error": "账单不存在"}), 404
    db.session.delete(bill)
    db.session.commit()
    return jsonify({"message": "账单已删除"})
