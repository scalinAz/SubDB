"""
Простая защита паролем для внутреннего использования.

Это один общий пароль на всех (не учётные записи пользователей). Пароль задаётся
переменной окружения APP_PASSWORD. Если она не задана, сервер НЕ остаётся
открытым: вход невозможен, все защищённые эндпоинты отвечают ошибкой. Так
нельзя случайно выложить сервис без пароля, просто забыв про настройку.

После входа фронтенд получает токен и присылает его в заголовке
`Authorization: Bearer <токен>`. Токен вычисляется из пароля (PBKDF2), поэтому
сервер ничего не хранит. Смена APP_PASSWORD (или AUTH_SECRET) сразу делает
все выданные ранее токены недействительными.
"""

import asyncio
import hashlib
import hmac
import os
from functools import lru_cache

from fastapi import Header, HTTPException


@lru_cache(maxsize=4)
def _derive_token(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000
    ).hex()


def _expected_token():
    password = os.environ.get("APP_PASSWORD", "")
    if not password:
        return None
    salt = os.environ.get("AUTH_SECRET", "subcontractor-platform")
    return _derive_token(password, salt)


def password_configured() -> bool:
    return bool(os.environ.get("APP_PASSWORD"))


async def login(password: str) -> str:
    """Возвращает токен, если пароль верный. Иначе — ошибка 401."""
    if not password_configured():
        raise HTTPException(
            status_code=503,
            detail="На сервере не задан пароль (переменная окружения APP_PASSWORD).",
        )
    if not hmac.compare_digest(
        password.encode("utf-8"), os.environ["APP_PASSWORD"].encode("utf-8")
    ):
        # Небольшая задержка, чтобы перебор паролей был неудобным
        await asyncio.sleep(0.7)
        raise HTTPException(status_code=401, detail="Неверный пароль")
    return _expected_token()


def require_auth(authorization: str = Header(default="")):
    """Зависимость FastAPI: пропускает запрос только с верным токеном."""
    expected = _expected_token()
    if expected is None:
        raise HTTPException(
            status_code=503,
            detail="На сервере не задан пароль (переменная окружения APP_PASSWORD).",
        )
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not hmac.compare_digest(
        token.encode("utf-8"), expected.encode("utf-8")
    ):
        raise HTTPException(status_code=401, detail="Требуется вход")
