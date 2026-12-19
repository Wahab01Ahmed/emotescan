from datetime import datetime, timezone
from app import db


def utc_now():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    user_id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum("user", "admin", name="user_role", native_enum=False),
        nullable=False,
        default="user",
    )
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    questionnaires = db.relationship("Questionnaire", back_populates="owner")
    responses = db.relationship("Response", back_populates="user")


class Questionnaire(db.Model):
    __tablename__ = "questionnaires"

    questionnaire_id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    category = db.Column(db.String(60), nullable=True, default="custom")
    status = db.Column(
        db.Enum("draft", "active", "archived", name="questionnaire_status", native_enum=False),
        nullable=False,
        default="draft",
    )
    is_template = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    updated_at = db.Column(db.DateTime, nullable=True, default=utc_now, onupdate=utc_now)

    owner = db.relationship("User", back_populates="questionnaires")
    questions = db.relationship(
        "Question",
        back_populates="questionnaire",
        cascade="all, delete-orphan",
        order_by="Question.order_index",
    )
    responses = db.relationship(
        "Response",
        back_populates="questionnaire",
        cascade="all, delete-orphan",
    )


class Question(db.Model):
    __tablename__ = "questions"

    question_id = db.Column(db.Integer, primary_key=True)
    questionnaire_id = db.Column(
        db.Integer,
        db.ForeignKey("questionnaires.questionnaire_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_text = db.Column(db.Text, nullable=False)
    question_type = db.Column(
        db.Enum("likert", "mcq", "text", name="question_type", native_enum=False),
        nullable=False,
    )
    options_json = db.Column(db.JSON, nullable=True)
    is_required = db.Column(db.Boolean, nullable=False, default=True)
    order_index = db.Column(db.Integer, nullable=False, default=1)

    questionnaire = db.relationship("Questionnaire", back_populates="questions")
    answers = db.relationship(
        "Answer",
        back_populates="question",
        cascade="all, delete-orphan",
    )


class Response(db.Model):
    __tablename__ = "responses"

    response_id = db.Column(db.Integer, primary_key=True)
    questionnaire_id = db.Column(
        db.Integer,
        db.ForeignKey("questionnaires.questionnaire_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    submitted_at = db.Column(db.DateTime, nullable=False, default=utc_now)
    inference_ms = db.Column(db.Float, nullable=True)
    is_custom_snapshot = db.Column(db.Boolean, nullable=True, default=True)
    analysis_meta_json = db.Column(db.JSON, nullable=True)

    questionnaire = db.relationship("Questionnaire", back_populates="responses")
    user = db.relationship("User", back_populates="responses")
    answers = db.relationship(
        "Answer",
        back_populates="response",
        cascade="all, delete-orphan",
    )
    emotion_results = db.relationship(
        "EmotionResult",
        back_populates="response",
        cascade="all, delete-orphan",
    )


class Answer(db.Model):
    __tablename__ = "answers"
    __table_args__ = (
        db.UniqueConstraint("response_id", "question_id", name="uq_response_question"),
    )

    answer_id = db.Column(db.Integer, primary_key=True)
    response_id = db.Column(
        db.Integer,
        db.ForeignKey("responses.response_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_id = db.Column(
        db.Integer,
        db.ForeignKey("questions.question_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    answer_text = db.Column(db.Text, nullable=True)
    numeric_value = db.Column(db.Float, nullable=True)

    response = db.relationship("Response", back_populates="answers")
    question = db.relationship("Question", back_populates="answers")


class EmotionResult(db.Model):
    __tablename__ = "emotion_results"

    result_id = db.Column(db.Integer, primary_key=True)
    response_id = db.Column(
        db.Integer,
        db.ForeignKey("responses.response_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    emotion_label = db.Column(db.String(50), nullable=False)
    confidence_score = db.Column(db.Float, nullable=False)
    is_dominant = db.Column(db.Boolean, nullable=False, default=False)
    model_version = db.Column(db.String(50), nullable=False, default="weighted-lexicon-v1")
    created_at = db.Column(db.DateTime, nullable=False, default=utc_now)

    response = db.relationship("Response", back_populates="emotion_results")
