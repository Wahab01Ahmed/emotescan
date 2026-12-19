import os
from pathlib import Path

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text
from werkzeug.middleware.proxy_fix import ProxyFix

from config import Config

db = SQLAlchemy()
migrate = Migrate()


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    if os.getenv("FLASK_ENV") == "production":
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_app(app)
    migrate.init_app(app, db)
    if app.config.get("CORS_ORIGINS"):
        CORS(
            app,
            resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
            supports_credentials=True,
        )

    from app import models
    from app.routes.auth import auth_bp
    from app.routes.dashboard import dashboard_bp
    from app.routes.model_info import model_info_bp
    from app.routes.questionnaires import questionnaires_bp
    from app.routes.responses import responses_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(questionnaires_bp)
    app.register_blueprint(responses_bp)
    app.register_blueprint(model_info_bp)

    @app.get("/api/health")
    def health_check():
        try:
            db.session.execute(text("SELECT 1"))
            return jsonify({"status": "ok", "database": "connected"}), 200
        except Exception as exc:
            return jsonify({"status": "error", "database": str(exc)}), 500

    dist_dir = (Path(__file__).resolve().parents[2] / "frontend" / "dist").resolve()
    if dist_dir.is_dir():
        @app.get("/", defaults={"path": ""})
        @app.get("/<path:path>")
        def serve_spa(path):
            if path == "api" or path.startswith("api/"):
                return jsonify({"error": "Not found."}), 404
            if path:
                candidate = (dist_dir / path).resolve()
                if candidate.is_file() and candidate.is_relative_to(dist_dir):
                    return send_from_directory(dist_dir, path)
            return send_from_directory(dist_dir, "index.html")

    return app
