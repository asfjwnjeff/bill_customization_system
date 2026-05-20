import json
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from models import db, Template
from config import CURRENT_USER_ID

api_templates_bp = Blueprint("api_templates", __name__)


@api_templates_bp.route("/templates", methods=["GET"])
def list_templates():
    templates = Template.query.filter_by(is_example=False, user_id=CURRENT_USER_ID).order_by(Template.updated_at.desc()).all()
    return jsonify([t.to_dict() for t in templates])


@api_templates_bp.route("/templates/examples", methods=["GET"])
def list_examples():
    templates = Template.query.filter_by(is_example=True).order_by(Template.id).all()
    return jsonify([t.to_dict() for t in templates])


@api_templates_bp.route("/templates/<int:tmpl_id>", methods=["GET"])
def get_template(tmpl_id):
    tmpl = db.session.get(Template, tmpl_id)
    if not tmpl:
        return jsonify({"error": "模板不存在"}), 404
    return jsonify(tmpl.to_dict())


@api_templates_bp.route("/templates", methods=["POST"])
def create_template():
    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "模板名称不能为空"}), 400
    tmpl = Template(
        name=data["name"],
        report_type=data.get("report_type", "group"),
        user_id=CURRENT_USER_ID,
        row_fields=json.dumps(data.get("row_fields", [])),
        col_fields=json.dumps(data.get("col_fields", [])),
        value_fields=json.dumps(data.get("value_fields", [])),
        filter_tree=json.dumps(data.get("filter_tree")) if data.get("filter_tree") else None,
        sort_configs=json.dumps(data.get("sort_configs", [])),
        style_config=json.dumps(data.get("style_config", {})),
        is_example=False,
    )
    db.session.add(tmpl)
    db.session.commit()
    return jsonify(tmpl.to_dict()), 201


@api_templates_bp.route("/templates/<int:tmpl_id>", methods=["PUT"])
def update_template(tmpl_id):
    tmpl = db.session.get(Template, tmpl_id)
    if not tmpl:
        return jsonify({"error": "模板不存在"}), 404
    if tmpl.is_example:
        return jsonify({"error": "示例模板不可修改"}), 403
    data = request.get_json()
    if not data:
        return jsonify({"error": "请求数据为空"}), 400
    if "name" in data:
        tmpl.name = data["name"]
    if "report_type" in data:
        tmpl.report_type = data["report_type"]
    if "row_fields" in data:
        tmpl.row_fields = json.dumps(data["row_fields"])
    if "col_fields" in data:
        tmpl.col_fields = json.dumps(data["col_fields"])
    if "value_fields" in data:
        tmpl.value_fields = json.dumps(data["value_fields"])
    if "filter_tree" in data:
        tmpl.filter_tree = json.dumps(data["filter_tree"]) if data["filter_tree"] else None
    if "sort_configs" in data:
        tmpl.sort_configs = json.dumps(data["sort_configs"])
    if "style_config" in data:
        tmpl.style_config = json.dumps(data["style_config"])
    tmpl.updated_at = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify(tmpl.to_dict())


@api_templates_bp.route("/templates/<int:tmpl_id>", methods=["DELETE"])
def delete_template(tmpl_id):
    tmpl = db.session.get(Template, tmpl_id)
    if not tmpl:
        return jsonify({"error": "模板不存在"}), 404
    if tmpl.is_example:
        return jsonify({"error": "示例模板不可删除"}), 403
    db.session.delete(tmpl)
    db.session.commit()
    return jsonify({"message": "模板已删除"})


@api_templates_bp.route("/templates/<int:tmpl_id>/duplicate", methods=["POST"])
def duplicate_template(tmpl_id):
    tmpl = db.session.get(Template, tmpl_id)
    if not tmpl:
        return jsonify({"error": "模板不存在"}), 404
    new_tmpl = Template(
        name=tmpl.name + " (副本)",
        report_type=tmpl.report_type,
        user_id=CURRENT_USER_ID,
        row_fields=tmpl.row_fields,
        col_fields=tmpl.col_fields,
        value_fields=tmpl.value_fields,
        filter_tree=tmpl.filter_tree,
        sort_configs=tmpl.sort_configs,
        style_config=tmpl.style_config,
        is_example=False,
    )
    db.session.add(new_tmpl)
    db.session.commit()
    return jsonify(new_tmpl.to_dict()), 201
