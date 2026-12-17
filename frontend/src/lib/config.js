// Адрес бэкенда.
//
// Локально оставьте пустым: запросы идут на тот же адрес, а Vite проксирует /api
// на localhost:8000 (см. vite.config.js).
// На Render, если фронтенд и бэкенд на разных адресах, задайте переменную
// VITE_API_BASE_URL (например, https://subcontractor-platform-api.onrender.com)
// в настройках статического сайта. Имя VITE_API_URL тоже подходит.
// Vite подставляет значение при сборке, поэтому после изменения нужен новый деплой.
const raw = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || "";
export const API_BASE = raw.trim().replace(/\/+$/, "");
