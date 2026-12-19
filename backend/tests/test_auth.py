from app import db
from app.models import User


def test_register_login_me_logout_lifecycle(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Student",
            "email": "  STUDENT@Example.com ",
            "password": "password123",
            "confirm_password": "password123",
        },
    )
    assert reg.status_code == 201
    user_data = reg.get_json()["user"]
    assert user_data["email"] == "student@example.com"
    assert user_data["role"] == "user"

    # Register does not auto-login
    assert client.get("/api/auth/me").status_code == 401

    login = client.post(
        "/api/auth/login",
        json={"email": "student@example.com", "password": "password123"},
    )
    assert login.status_code == 200
    assert login.get_json()["user"]["email"] == "student@example.com"

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.get_json()["user"]["full_name"] == "Test Student"

    logout = client.post("/api/auth/logout")
    assert logout.status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_register_validation_and_duplicate_email(client):
    bad_email = client.post(
        "/api/auth/register",
        json={
            "full_name": "Bad Email",
            "email": "not-an-email",
            "password": "password123",
            "confirm_password": "password123",
        },
    )
    assert bad_email.status_code == 400

    short_pw = client.post(
        "/api/auth/register",
        json={
            "full_name": "Short PW",
            "email": "short@example.com",
            "password": "short",
            "confirm_password": "short",
        },
    )
    assert short_pw.status_code == 400

    mismatch = client.post(
        "/api/auth/register",
        json={
            "full_name": "Mismatch",
            "email": "mismatch@example.com",
            "password": "password123",
            "confirm_password": "password999",
        },
    )
    assert mismatch.status_code == 400

    first = client.post(
        "/api/auth/register",
        json={
            "full_name": "Dup User",
            "email": "dup@example.com",
            "password": "password123",
            "confirm_password": "password123",
        },
    )
    assert first.status_code == 201

    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Dup Again",
            "email": "DUP@example.com",
            "password": "password123",
            "confirm_password": "password123",
        },
    )
    assert dup.status_code == 409


def test_login_invalid_credentials_and_missing_fields(client, make_user):
    make_user(email="real@example.com", password="password123")

    assert client.post("/api/auth/login", json={"email": "real@example.com"}).status_code == 400
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "real@example.com", "password": "wrongpassword"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/auth/login",
            json={"email": "ghost@example.com", "password": "password123"},
        ).status_code
        == 401
    )


def test_protected_routes_require_auth(client):
    endpoints = [
        ("get", "/api/auth/me"),
        ("get", "/api/dashboard/summary"),
        ("get", "/api/model/info"),
        ("get", "/api/questionnaires"),
        ("post", "/api/questionnaires"),
        ("get", "/api/responses"),
        ("get", "/api/responses/stats"),
    ]
    for method, url in endpoints:
        res = getattr(client, method)(url)
        assert res.status_code == 401, f"{method.upper()} {url} returned {res.status_code}"


def test_deleted_user_session_invalidated(app, make_user, login_client):
    u = make_user(email="temp@example.com", password="password123")
    c = login_client(u["email"], u["password"])
    assert c.get("/api/auth/me").status_code == 200

    with app.app_context():
        user = db.session.get(User, u["user_id"])
        db.session.delete(user)
        db.session.commit()

    assert c.get("/api/auth/me").status_code == 401


def test_model_info_authenticated(make_user, login_client):
    u = make_user(email="ml@example.com", password="password123")
    c = login_client(u["email"], u["password"])
    res = c.get("/api/model/info")
    assert res.status_code == 200
    body = res.get_json()
    assert body["active_model_version"] == "hybrid-ml-v2"
    assert body["ml_ready"] is True
    assert body["report"] is not None
    assert len(body["report"]["negation_sanity_checks"]) == 24
