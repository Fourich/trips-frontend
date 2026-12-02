# Т-Путешествия · фронтенд

React-приложение для поиска рейсов и отелей, оформления поездки и просмотра заказа.

## Запуск в Docker

```sh
git clone https://github.com/Fourich/trips-frontend.git
cd trips-frontend
docker compose up -d --build --wait
```

Фронтенд открывается [на порту 3000](http://127.0.0.1:3000/). Поиск и оформление используют отдельный бэкенд `trips` с API `/api/v2`. По умолчанию Nginx отправляет запросы на порт 8080 компьютера через `http://host.docker.internal:8080`.

Если бэкенд работает по другому адресу, задайте `TRIPS_API_TARGET` в окружении Compose. Укажите адрес, доступный из контейнера, например `http://host.docker.internal:18080`. На Linux бэкенд должен принимать соединения с адреса Docker, к которому привязан `host.docker.internal`.

Проверки фронтенда запускаются командой `npm test` после `npm ci`.
