from flask import Flask
from config import SQLALCHEMY_DATABASE_URI, SQLALCHEMY_TRACK_MODIFICATIONS, SECRET_KEY
from models import db
from seed_data import init_seed_data


def create_app():
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = SQLALCHEMY_DATABASE_URI
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = SQLALCHEMY_TRACK_MODIFICATIONS
    app.config["SECRET_KEY"] = SECRET_KEY

    db.init_app(app)

    with app.app_context():
        db.create_all()
        init_seed_data()

    from routes.views import views_bp
    from routes.api_templates import api_templates_bp
    from routes.api_bills import api_bills_bp
    from routes.api_data import api_data_bp
    from routes.api_reports import api_reports_bp

    app.register_blueprint(views_bp)
    app.register_blueprint(api_templates_bp, url_prefix="/api")
    app.register_blueprint(api_bills_bp, url_prefix="/api")
    app.register_blueprint(api_data_bp, url_prefix="/api")
    app.register_blueprint(api_reports_bp, url_prefix="/api")

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True, port=5000)
