import json
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


class Template(db.Model):
    __tablename__ = "templates"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    report_type = db.Column(db.String(20), nullable=False, default="group")
    user_id = db.Column(db.String(50), nullable=False, default="zhangxm")
    row_fields = db.Column(db.Text, default="[]")
    col_fields = db.Column(db.Text, default="[]")
    value_fields = db.Column(db.Text, default="[]")
    filter_tree = db.Column(db.Text, nullable=True)
    sort_configs = db.Column(db.Text, default="[]")
    style_config = db.Column(db.Text, default="{}")
    is_example = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc),
                           onupdate=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "report_type": self.report_type,
            "user_id": self.user_id,
            "row_fields": json.loads(self.row_fields or "[]"),
            "col_fields": json.loads(self.col_fields or "[]"),
            "value_fields": json.loads(self.value_fields or "[]"),
            "filter_tree": json.loads(self.filter_tree) if self.filter_tree else None,
            "sort_configs": json.loads(self.sort_configs or "[]"),
            "style_config": json.loads(self.style_config or "{}"),
            "is_example": self.is_example,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M") if self.created_at else "",
            "updated_at": self.updated_at.strftime("%Y-%m-%d %H:%M") if self.updated_at else "",
        }


class Bill(db.Model):
    __tablename__ = "bills"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(200), nullable=False)
    customer = db.Column(db.String(100), nullable=False)
    period = db.Column(db.String(20), nullable=False)
    report_type = db.Column(db.String(20), nullable=False)
    total_amount = db.Column(db.Float, default=0.0)
    template_id = db.Column(db.Integer, db.ForeignKey("templates.id"), nullable=True)
    config_snapshot = db.Column(db.Text, nullable=True)
    user_id = db.Column(db.String(50), nullable=False, default="zhangxm")
    status = db.Column(db.String(20), nullable=False, default="generated")
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        type_names = {"list": "清单报表", "group": "分组报表", "cross": "交叉报表", "multi": "多Sheet报表"}
        return {
            "id": self.id,
            "name": self.name,
            "customer": self.customer,
            "period": self.period,
            "report_type": self.report_type,
            "report_type_name": type_names.get(self.report_type, self.report_type),
            "total_amount": self.total_amount,
            "template_id": self.template_id,
            "user_id": self.user_id,
            "status": self.status,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M") if self.created_at else "",
        }
