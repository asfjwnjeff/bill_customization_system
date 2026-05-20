from flask import Blueprint, render_template, request
from models import db, Template, Bill
from config import CURRENT_USER_NAME

views_bp = Blueprint("views", __name__)


@views_bp.route("/")
def index():
    return render_template("index.html", user_name=CURRENT_USER_NAME)


@views_bp.route("/designer")
def designer():
    template_id = request.args.get("template_id")
    tmpl_type = request.args.get("type")
    tmpl_data = None

    if template_id:
        tmpl = db.session.get(Template, template_id)
        if tmpl and not tmpl.is_example:
            tmpl_data = tmpl.to_dict()
    elif tmpl_type:
        tmpl = Template.query.filter_by(report_type=tmpl_type, is_example=True).first()
        if tmpl:
            tmpl_data = tmpl.to_dict()

    return render_template("designer.html", user_name=CURRENT_USER_NAME, template_data=tmpl_data)


@views_bp.route("/bills")
def bill_list():
    return render_template("bill_list.html", user_name=CURRENT_USER_NAME)
