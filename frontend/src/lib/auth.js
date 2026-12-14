import { API_BASE } from "./config.js";

const TOKEN_KEY = "auth-token";
export const LOGOUT_EVENT = "auth:logout";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // хранилище недоступно: вход будет действовать только до перезагрузки
  }
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ничего не делаем
  }
}

// Выход: забываем токен и сообщаем приложению, что нужно показать экран входа.
export function logout() {
  clearToken();
  window.dispatchEvent(new Event(LOGOUT_EVENT));
}

export async function login(password) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
  } catch {
    throw new Error("Не удалось связаться с сервером. Попробуйте ещё раз.");
  }

  if (res.status === 401) throw new Error("Неверный пароль");
  if (res.status === 503) {
    throw new Error("На сервере не настроен пароль. Обратитесь к администратору.");
  }
  if (!res.ok) throw new Error(`Сервер вернул ошибку (${res.status})`);

  const { token } = await res.json();
  setToken(token);
}

// Проверяет, что сохранённый токен всё ещё действует.
export async function checkToken() {
  const token = getToken();
  if (!token) return false;
  try {
    const res = await fetch(`${API_BASE}/api/auth/check`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    // Сервер недоступен (например, просыпается на бесплатном тарифе).
    // Токен не сбрасываем: он может быть верным.
    return true;
  }
}
