# EmoteScan

EmoteScan is a full-stack emotion self-reflection web application built with **Flask**, **PostgreSQL**, **React + Vite**, and an offline hybrid ML engine (**`hybrid-ml-v2`**). Users can complete built-in 8-10 question diagnostic templates or custom questionnaires combining Likert scales, multiple-choice prompts, and free-text notes, then review calibrated probability breakdowns, trends, and model diagnostics.

> **Non-Clinical Disclaimer:** EmoteScan provides self-reflection feedback only and is not a clinical or medical diagnostic tool.

---

## Architecture & Stack

- **Backend (`backend/`)**: Flask REST API, SQLAlchemy, Flask-Migrate, Flask-CORS, session cookie authentication, and RBAC (`user` / `admin`). Runs on `http://127.0.0.1:5001`.
- **Database**: PostgreSQL for runtime (`users`, `questionnaires`, `questions`, `responses`, `answers`, `emotion_results`). Automated tests use isolated per-test SQLite databases via `backend/tests/conftest.py`.
- **Frontend (`frontend/`)**: React + Vite (`vite v8.4.4`), Tailwind CSS, React Router, and Recharts. Runs on `http://localhost:5173`.
- **Offline ML Engine (`ml_engine/`)**:
  - `HybridMLAnalyzer` fuses structured psychometric model probabilities with negation-aware TF-IDF text probabilities (`hybrid-ml-v2`).
  - Falls back automatically to `StructuredWeightedAnalyzer` (`weighted-lexicon-v1`) if `.joblib` artifacts are missing.
  - Zero external AI APIs required at runtime.

---

## Setup (Fresh Clone)

1. **Backend environment & database**
   - Create a virtualenv inside `backend/.venv` and install backend dependencies.
   - Ensure PostgreSQL is running and configure `backend/.env` to match the settings read by `backend/config.py` (optional: `EMOTION_CONFIDENCE_CUTOFF`, default `0.35`).
   - Run migrations (if applying fresh schema) and seed the 6 built-in templates:
     ```zsh
     cd backend
     .venv/bin/flask db upgrade
     .venv/bin/python seed.py
     ```

2. **Frontend dependencies**
   ```zsh
   cd frontend
   npm install
   ```

3. **Train offline ML artifacts**
   Binary `.joblib` models are **not** tracked in Git (only JSON metadata and scripts are committed). Generate local model artifacts before starting the server:
   ```zsh
   cd ..
   backend/.venv/bin/python -m ml_engine.train_pipeline
   ```

4. **Start both servers**
   - **One-command launcher** (from repo root):
     ```zsh
     ./start.sh
     ```
   - **Or manually in two terminals:**
     - Backend: `cd backend && .venv/bin/python run.py` (`http://127.0.0.1:5001`)
     - Frontend: `cd frontend && npm run dev` (`http://localhost:5173`)

---

## API Overview

| Group | Endpoints |
| :--- | :--- |
| Health | `GET /api/health` |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Dashboard | `GET /api/dashboard/summary` |
| Questionnaires | `GET /api/questionnaires`, `POST /api/questionnaires`, `GET /api/questionnaires/<id>`, `PUT /api/questionnaires/<id>`, `DELETE /api/questionnaires/<id>`, `POST /api/questionnaires/<id>/clone` |
| Submissions & Analytics | `POST /api/questionnaires/<id>/responses`, `GET /api/responses`, `GET /api/responses/stats`, `GET /api/responses/<id>`, `DELETE /api/responses/<id>` |
| Model Info | `GET /api/model/info` |

---

## Testing & Verification

```zsh
# Backend test suite (26 tests: auth lifecycle, RBAC isolation, CRUD, locked questions, optimistic locking, timezone offsets, 30Q deep profile, rollback, answers validation, is_near_tie, ML engine)
cd backend && .venv/bin/python -m pytest -v

# Frontend production build
cd frontend && npm run build
```

All tests except the live `/api/health` check run against temporary per-test SQLite databases and do not modify PostgreSQL data.

---

## Offline ML Benchmarks (`hybrid-ml-v2`)

Model winners are chosen solely on the **validation split** using a calibration-aware score to support soft probability fusion without test-set leakage:

`val_macro_f1 - 0.25 * val_log_loss`

### Structured Models (`2520 train / 540 val / 540 test`)

| Model | Val F1 | Accuracy | Macro F1 | Log Loss | ECE |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `mlp_neural_net` | 93.91% | 94.44% | 94.44% | 0.2403 | 0.0362 |
| **`extra_trees` (Winner)** | **94.09%** | **93.89%** | **93.88%** | **0.2447** | **0.0421** |
| `soft_voting_ensemble` | 93.91% | 93.70% | 93.69% | 0.2353 | 0.0351 |
| `random_forest` | 93.72% | 93.70% | 93.68% | 0.2533 | 0.0235 |
| `logistic_regression` | 93.91% | 93.52% | 93.51% | 0.2409 | 0.0302 |

### Text Models (`2112 train / 480 val / 480 test`)

| Model | Val F1 | Val Log Loss | Accuracy | Macro F1 | Log Loss | ECE |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **`tfidf_logreg` (Winner)** | **89.90%** | **0.4485** | **92.92%** | **92.84%** | **0.2645** | **0.0725** |
| `tfidf_sgd_logloss` | 89.90% | 0.4909 | 92.92% | 92.83% | 0.3391 | 0.1370 |
| `tfidf_complement_nb` | 93.46% | 0.7395 | 82.92% | 82.29% | 0.7474 | 0.2492 |

`tfidf_complement_nb` edged `tfidf_logreg` on raw Val F1 (`93.46%` vs `89.90%`), but dropped by 10.55 percentage points on the held-out test set with ~2.8x worse Log Loss and ~3.4x worse ECE. Calibration-aware selection rejected it in favor of `tfidf_logreg`.

### Blind & Negation Regression Suite (`24/24` Passed)

- **Negation handling:** `negation_not_happy` -> `sad` (`97.0%`), `negation_not_okay` -> `sad` (`97.2%`), `negation_stress` -> `stressed` (`99.1%`), `negation_not_stressed` -> `calm` (`98.6%`).
- **Stopword traps & factual neutral bias:** `waiting_bus_trap` -> `neutral` (`90.6%`), `neutral_factual` -> `neutral` (`81.8%`), `too_many_coffee_trap` -> `neutral` (`75.3%`).
- **Zero-signal dampening:** When a text note has no affect cues alongside structured answers, `text_weight` is capped at `<= 0.10`.
- **Neutral OOD calibration (`tfidf_logreg`):**
  - Intercepts: `neutral: 0.458`, `happy: 0.295`, `sad: -0.0`, `anxious: -0.078`, `calm: -0.109`, `stressed: -0.566`
  - `no_signal` weights: `neutral: 2.358`, `sad: 0.787`, `happy: -0.296`, `stressed: -0.808`, `anxious: -1.018`, `calm: -1.024`

---

## Known Limitations & Defense Notes

1. **Sharp probabilities on explicit lexicon phrases:** Most explicit affect probes score `97.0%-99.8%` (`happy_casual`: `92.7%`), even though overall held-out ECE is `0.0725`.
2. **Implicit affect in text-only notes:** Without affect cues, lexical/TF-IDF models default conservatively to `neutral` rather than guessing `happy` (e.g., `sad_subtle` -> `neutral` at `83.3%`). Pairing text with structured items mitigates this in practice.
3. **Explainability trace coupling:** `HybridMLAnalyzer` currently adds `_score_text()` hits into `raw_scores` (used by the structured model) while also scoring text separately through `text_model`. Decoupling those two paths is a clean future refinement.
4. **Edge-case behaviors noted during testing:**
   - The ambiguous-margin guard in `emotion_service.py` checks `top_score < 0.50`, so an exact `50% / 50%` 2-emotion tie selects the first label instead of `uncertain`.
   - `PUT /api/questionnaires/<id>` returns `409` when deleting questions with saved responses, while still permitting in-place edits to answered question text/type.
5. **Frontend bundle size:** Vite reports a harmless `> 500 kB` chunk warning (`dist/assets/index-Ck-0aW5D.js`, `836.46 kB`) due to Recharts; lazy-loading `/history` is an optional optimization.
