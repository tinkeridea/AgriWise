"""Tests for Supabase-compatible and local PostgreSQL/PostGIS schema initialization."""

import psycopg
import pytest

from app import schema


class _FakeSchemaCursor:
    def __init__(self, ext_schema: str | None, active_schemas: list[str], fail_create_ext: bool = False):
        self.ext_schema = ext_schema
        self.active_schemas = active_schemas
        self.fail_create_ext = fail_create_ext
        self.executed: list[str] = []
        self._result = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query, _params=None):
        q = str(query)
        self.executed.append(" ".join(q.split()))
        self._result = None

        if "FROM pg_extension WHERE extname = 'postgis'" in q:
            self._result = (self.ext_schema,) if self.ext_schema else None
        elif "SELECT current_schemas(false)" in q:
            self._result = (self.active_schemas,)
        elif "CREATE EXTENSION" in q and self.fail_create_ext:
            raise psycopg.errors.InsufficientPrivilege("permission denied to create extension")

    def fetchone(self):
        return self._result


class _FakeSchemaConn:
    def __init__(self, cursor: _FakeSchemaCursor):
        self._cursor = cursor
        self.committed = False

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return self._cursor

    def commit(self):
        self.committed = True


def test_ensure_schema_uses_existing_supabase_extensions_schema(monkeypatch) -> None:
    cur = _FakeSchemaCursor(ext_schema="extensions", active_schemas=["public"])
    conn = _FakeSchemaConn(cur)
    monkeypatch.setattr(schema.psycopg, "connect", lambda *_a, **_kw: conn)

    schema.ensure_schema("postgresql://example")

    assert conn.committed is True
    assert not any("CREATE EXTENSION" in stmt for stmt in cur.executed)
    assert not any("pgcrypto" in stmt for stmt in cur.executed)
    assert any("search_path" in stmt and "extensions" in stmt for stmt in cur.executed)


def test_ensure_schema_skips_create_extension_when_already_in_public(monkeypatch) -> None:
    cur = _FakeSchemaCursor(ext_schema="public", active_schemas=["public"])
    conn = _FakeSchemaConn(cur)
    monkeypatch.setattr(schema.psycopg, "connect", lambda *_a, **_kw: conn)

    schema.ensure_schema("postgresql://example")

    assert conn.committed is True
    assert not any("CREATE EXTENSION" in stmt for stmt in cur.executed)
    assert not any("SET search_path" in stmt for stmt in cur.executed)


def test_ensure_schema_raises_meaningful_error_when_postgis_cannot_be_created(monkeypatch) -> None:
    cur = _FakeSchemaCursor(ext_schema=None, active_schemas=["public"], fail_create_ext=True)
    conn = _FakeSchemaConn(cur)
    monkeypatch.setattr(schema.psycopg, "connect", lambda *_a, **_kw: conn)

    with pytest.raises(schema.SchemaInitializationError, match="Enable PostGIS"):
        schema.ensure_schema("postgresql://example")
