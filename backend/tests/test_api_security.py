"""API contract, upload validation, encoding, and security tests."""

from __future__ import annotations

import io
import json
import zipfile

from fastapi.testclient import TestClient

from tidelint.app import create_app
from tidelint.config import Settings
from tidelint.samples import sample_csv_bytes


def _client(max_mb: int = 10) -> TestClient:
    return TestClient(create_app(Settings(max_upload_mb=max_mb, demo_mode=True)))


def test_health_and_meta_and_openapi():
    c = _client()
    h = c.get("/health")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"
    assert h.headers["x-content-type-options"] == "nosniff"
    assert h.headers["x-frame-options"] == "DENY"

    m = c.get("/api/v1/meta")
    assert m.status_code == 200
    assert m.json()["telemetry"] is False
    assert m.json()["storage_mode"] == "stateless-in-memory"

    oa = c.get("/openapi.json")
    assert oa.status_code == 200
    paths = oa.json()["paths"]
    for p in (
        "/health",
        "/api/v1/inspect",
        "/api/v1/transform",
        "/api/v1/convert",
        "/api/v1/validate",
        "/api/v1/mask",
        "/api/v1/recipes",
    ):
        assert p in paths


def test_sample_and_inspect():
    c = _client()
    s = c.get("/api/v1/sample")
    assert s.status_code == 200
    assert s.json()["dataset"]["is_sample"] is True
    assert s.json()["total_problems"] > 0

    r = c.post("/api/v1/inspect", files={"file": ("sample.csv", sample_csv_bytes(), "text/csv")})
    assert r.status_code == 200
    assert r.json()["dataset"]["row_count"] == 12


def test_transform_download_and_preview():
    c = _client()
    steps = json.dumps(
        [
            {"op": "trim_normalize"},
            {"op": "drop_empty_rows"},
            {"op": "dedupe"},
            {"op": "mask_pii", "params": {"strategy": "partial"}},
            {"op": "neutralize_formulas"},
        ]
    )
    prev = c.post(
        "/api/v1/transform",
        files={"file": ("s.csv", sample_csv_bytes(), "text/csv")},
        data={"steps": steps, "mode": "preview"},
    )
    assert prev.status_code == 200
    assert prev.json()["summary"]["rows_before"] == 12
    assert prev.json()["summary"]["rows_after"] == 10

    dl = c.post(
        "/api/v1/transform",
        files={"file": ("../../evil.csv", sample_csv_bytes(), "text/csv")},
        data={"steps": steps, "mode": "download", "output_format": "csv"},
    )
    assert dl.status_code == 200
    assert ".." not in dl.headers["content-disposition"]
    body = dl.content.decode("utf-8")
    assert "asha.verma@example.com" not in body
    assert "'=CMD|" in body


def test_convert_mask_validate():
    c = _client()
    conv = c.post(
        "/api/v1/convert",
        files={"file": ("s.csv", sample_csv_bytes(), "text/csv")},
        data={"output_format": "json"},
    )
    assert conv.status_code == 200
    data = conv.json()
    assert len(data) == 12

    masked = c.post(
        "/api/v1/mask",
        files={"file": ("s.csv", sample_csv_bytes(), "text/csv")},
        data={"options": json.dumps({"strategy": "redact"})},
    )
    assert masked.status_code == 200
    assert "[REDACTED:email]" in masked.content.decode("utf-8")

    rules = json.dumps([{"column": "email", "rule": "email"}])
    val = c.post(
        "/api/v1/validate", files={"file": ("s.csv", sample_csv_bytes(), "text/csv")}, data={"rules": rules}
    )
    assert val.status_code == 200
    assert val.json()["violation_count"] >= 1


def test_upload_edge_cases_and_security():
    c = _client(max_mb=1)

    # Empty file
    assert c.post("/api/v1/inspect", files={"file": ("empty.csv", b"", "text/csv")}).status_code == 400
    # Unsupported extension
    assert (
        c.post(
            "/api/v1/inspect", files={"file": ("bad.exe", b"MZ123", "application/octet-stream")}
        ).status_code
        == 415
    )
    # Fake xlsx (not a zip)
    assert (
        c.post(
            "/api/v1/inspect", files={"file": ("fake.xlsx", b"not-a-zip", "application/octet-stream")}
        ).status_code
        == 400
    )
    # Corrupt JSON
    assert (
        c.post("/api/v1/inspect", files={"file": ("bad.json", b"{broken", "application/json")}).status_code
        == 400
    )
    # Latin-1 encoded CSV decodes cleanly with warning
    latin = "name,city\nJos\xe9,Z\xfcrich\n".encode("latin-1")
    r = c.post("/api/v1/inspect", files={"file": ("latin.csv", latin, "text/csv")})
    assert r.status_code == 200
    assert r.json()["preview_rows"][0]["name"] == "José"
    # Oversize upload rejected with 413
    big = b"a,b\n" + b"1,2\n" * 350_000  # ~1.4 MB > 1 MB cap
    assert c.post("/api/v1/inspect", files={"file": ("big.csv", big, "text/csv")}).status_code == 413
    # Binary null bytes rejected
    assert (
        c.post("/api/v1/inspect", files={"file": ("bin.csv", b"a\x00b\x00c", "text/csv")}).status_code == 400
    )
    # Corrupt zip labeled .xlsx
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("not_excel.txt", "hello")
    assert (
        c.post(
            "/api/v1/inspect", files={"file": ("bad.xlsx", buf.getvalue(), "application/octet-stream")}
        ).status_code
        == 400
    )


def test_recipes_crud():
    c = _client()
    r = c.get("/api/v1/recipes")
    assert r.status_code == 200
    assert len(r.json()) == 3
    builtin_id = r.json()[0]["id"]
    assert c.delete(f"/api/v1/recipes/{builtin_id}").status_code == 400

    created = c.post(
        "/api/v1/recipes",
        json={
            "name": "Custom Trim",
            "description": "Trim only",
            "steps": [{"op": "trim_normalize"}],
        },
    )
    assert created.status_code == 201
    rid = created.json()["id"]
    assert c.delete(f"/api/v1/recipes/{rid}").status_code == 200
    assert c.delete(f"/api/v1/recipes/{rid}").status_code == 404
