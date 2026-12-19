import re
from functools import wraps
from flask import Blueprint, g, jsonify, request, session
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash

from app import db
from app.models import User

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def serialize_user(user):
    return {
        "user_id": user.user_id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "created_at": user.created_at.isoformat(),
    }


def login_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user_id = session.get("user_id")
        if not user_id:
            return jsonify({"error": "Authentication required."}), 401
        user = db.session.get(User, user_id)
        if not user:
            session.clear()
            return jsonify({"error": "Authentication required."}), 401
        g.current_user = user
        return fn(*args, **kwargs)

    return wrapper


def _parse_json_object(req):
    import json
    payload = req.get_json(silent=True)
    if isinstance(payload, str):
        try:
            payload = json.loads(payload)
        except Exception:
            return None
    return payload if isinstance(payload, dict) else None


@auth_bp.post("/register")
def register():
    data = _parse_json_object(request)
    if data is None:
        return jsonify({"error": "Invalid JSON object payload."}), 400
    full_name = str(data.get("full_name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password")
    confirm_password = data.get("confirm_password")

    if not full_name:
        return jsonify({"error": "Full name is required."}), 400
    if len(full_name) > 120:
        return jsonify({"error": "Full name must be 120 characters or fewer."}), 400
    if not email or not EMAIL_RE.match(email) or len(email) > 180:
        return jsonify({"error": "Please enter a valid email address."}), 400
    if not isinstance(password, str) or len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400
    if not isinstance(confirm_password, str) or password != confirm_password:
        return jsonify({"error": "Passwords do not match."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "Email already in use."}), 409

    user = User(
        full_name=full_name,
        email=email,
        password_hash=generate_password_hash(password),
        role="user",
    )

    try:
        db.session.add(user)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Email already in use."}), 409

    return (
        jsonify(
            {
                "message": "Account created successfully. Please log in.",
                "user": serialize_user(user),
            }
        ),
        201,
    )


@auth_bp.post("/login")
def login():
    data = _parse_json_object(request)
    if data is None:
        return jsonify({"error": "Invalid JSON object payload."}), 400
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password")

    if not email or not isinstance(password, str) or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Invalid email or password."}), 401

    session.clear()
    session["user_id"] = user.user_id

    return (
        jsonify(
            {
                "message": "Login successful.",
                "user": serialize_user(user),
            }
        ),
        200,
    )


@auth_bp.post("/logout")
def logout():
    session.clear()
    return jsonify({"message": "Logged out successfully."}), 200


@auth_bp.get("/me")
@login_required
def me():
    return jsonify({"user": serialize_user(g.current_user)}), 200
