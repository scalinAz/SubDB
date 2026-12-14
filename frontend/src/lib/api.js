// Обращения к бэкенду.
//
// Все запросы идут через apiFetch: он добавляет адрес бэкенда и токен входа.
// Если сервер отвечает 401 (токен устарел или пароль сменили), токен
// сбрасывается и приложение возвращает на экран входа.

import { API_BASE } from "./config.js";
import { getToken, clearToken, LOGOUT_EVENT } from "./auth.js";

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(`Не удалось связаться с сервером (${path}). Попробуйте ещё раз.`);
  }

  if (res.status === 401) {
    clearToken();
    window.dispatchEvent(new Event(LOGOUT_EVENT));
    throw new Error("Сессия закончилась. Войдите заново.");
  }
  if (!res.ok) {
    throw new Error(`Сервер вернул ошибку (${res.status})`);
  }
  return res;
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// --- SRF / RFQ ---

// SRF (PDF) читается на сервере: он экспортируется как настоящая таблица, и
// pdfplumber достаёт поля по подписям детерминированно, без ИИ.
export async function extractSrfFields(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiFetch("/api/srf/extract", { method: "POST", body: formData });
  return res.json();
}

// Генерирует итоговый RFQ (.docx) на сервере из полей (тех же, что и в
// предпросмотре) и запускает скачивание. Оформление берётся из настоящего
// Word-шаблона на сервере.
export async function downloadRfqDocx(fields) {
  const res = await apiFetch("/api/rfq/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
  saveBlob(await res.blob(), "RFQ.docx");
}

// --- CBE (сравнение коммерческих предложений) ---

export async function fetchCbeReference() {
  const res = await apiFetch("/api/cbe/reference");
  return res.json();
}

// Отправляет все загруженные файлы разом. Бэкенд сам решает, как каждый
// читать (текстовый PDF или скан через OCR), и сопоставляет строки с
// фиксированными курсами шаблона по словарю ключевых слов, без ИИ.
export async function extractCbeFiles(files) {
  const formData = new FormData();
  files.forEach((f) => formData.append("files", f));
  const res = await apiFetch("/api/cbe/extract", { method: "POST", body: formData });
  return res.json();
}

// assignments: { vendorId: { canonicalItemId: price } }
export async function downloadCbeXlsx(assignments) {
  const res = await apiFetch("/api/cbe/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ assignments }),
  });
  saveBlob(await res.blob(), "CBE_Training.xlsx");
}
