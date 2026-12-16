const CACHE_NAME = "bar-pwa-v13";

// Основные файлы приложения
const APP_FILES = [
"./",
"./index.html",
"./manifest.json",
"./icon-512.png",
"./icon-192.png",
"./icon-180.png",
"./icon-32.png",
"./sex.png",
"./qrcode.min.js"  
];

// =====================================
// УСТАНОВКА
// =====================================

self.addEventListener("install", event => {

event.waitUntil((async () => {

const cache = await caches.open(CACHE_NAME);

for (const file of APP_FILES) {

  try {
    await cache.add(file);
  } catch (error) {
    console.warn("Не удалось сохранить файл:", file, error);
  }

}

await self.skipWaiting();
})());

});

// =====================================
// АКТИВАЦИЯ
// =====================================

self.addEventListener("activate", event => {

event.waitUntil((async () => {

const names = await caches.keys();

await Promise.all(
  names
    .filter(name =>
      name.startsWith("bar-pwa-") &&
      name !== CACHE_NAME
    )
    .map(name => caches.delete(name))
);

await self.clients.claim();
})());

});

// =====================================
// ЗАПРОСЫ
// =====================================

self.addEventListener("fetch", event => {

const request = event.request;
const url = new URL(request.url);

if (request.method !== "GET") return;

// orders.html всегда загружаем из сети
if (
  url.origin === self.location.origin &&
  url.pathname.endsWith("/orders.html")
) {
  event.respondWith(fetch(request, { cache: "no-store" }));
  return;
}
// Google Sheets: сначала сеть, затем кэш
if (url.hostname === "opensheet.elk.sh") {

event.respondWith((async () => {

const cache = await caches.open(CACHE_NAME);

try {

  // Всегда пытаемся получить свежие данные
  const response = await fetch(request, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("Ошибка загрузки меню");
  }

  // Проверяем корректность полученных данных
  const data = await response.clone().json();

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Некорректное меню");
  }

  // Сохраняем только корректное меню
  await cache.put(request, response.clone());

  return response;

} catch (error) {

  console.warn("Сеть недоступна, используем кэш меню");

  // Возвращаем последнее сохранённое меню
  const saved = await cache.match(request);

  if (saved) {
    return saved;
  }

  // Если кэша нет, сообщаем об ошибке
  return new Response("", {
    status: 503,
    statusText: "Меню недоступно"
  });

}
})());

return;
}
// Запросы к Cloudflare Worker не кэшируем
//if (url.hostname === "my-worker.andreyodr33.workers.dev") {
 // event.respondWith(fetch(request, { cache: "no-store" }));
 // return;
//}
// Запросы к Cloudflare Worker
if (url.hostname === "my-worker.andreyodr33.workers.dev") {

event.respondWith((async () => {

try {
  const response = await fetch(request, {
    cache: "no-store"
  });

  return response;

} catch (error) {

  return new Response(
    "Ошибка обращения к Cloudflare: " + error.message,
    {
      status: 503,
      headers: {
        "Content-Type": "text/plain"
      }
    }
  );

}
})());

return;
}
event.respondWith((async () => {

const cache = await caches.open(CACHE_NAME);

// Проверяем наличие файла в кэше
const saved = await cache.match(request);

if (saved) {
  return saved;
}

// Если файл отсутствует в кэше,
// загружаем его из интернета
try {

  const response = await fetch(request);

  // Сохраняем успешный ответ
  if (response.ok || response.type === "opaque") {

    try {
      await cache.put(request, response.clone());
    } catch (error) {
      console.warn("Не удалось сохранить:", request.url, error);
    }

  }

  return response;

} catch (error) {

  // Если нет интернета,
  // возвращаем сохранённую главную страницу
  if (request.mode === "navigate") {

    const index = await cache.match("./index.html");

    if (index) return index;

  }

  // Остальные недоступные файлы
  return new Response("", {
    status: 503,
    statusText: "Файл недоступен офлайн"
  });

}
})());

});






