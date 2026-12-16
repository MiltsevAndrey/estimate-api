# Сметная · API

Курсовая, тема 46 «Смета небольшого проекта». Сервер рассчитывает стоимость работ и материалов, прибавляет резерв, хранит несколько смет и позволяет их редактировать.

[Swagger UI](https://miltsevandrey.github.io/estimate-api/) · [OpenAPI](docs/openapi.json) · [Интерфейс](https://miltsevandrey.github.io/estimate-web/)

## Запуск

В корневом каталоге репозитория (Docker с Linux-контейнерами):

```sh
docker build -t estimate-api:local .
docker run --rm -p 127.0.0.1:8080:8080 -v estimate-data:/data estimate-api:local
```

Вместо локальной сборки после публикации образа:

```sh
docker run --rm -p 127.0.0.1:8080:8080 -v estimate-data:/data ghcr.io/miltsevandrey/estimate-api:latest
```

Без Docker: установите Node.js 24, выполните `npm ci`, `npm test`, затем `npm start`. Зависимости времени выполнения не нужны. Состояние: http://127.0.0.1:8080/health. По умолчанию база в estimates.db, в контейнере — в /data/estimates.db. Именованный том сохраняет данные при пересоздании контейнера. Переменные окружения: HOST, PORT, DB_FILE, WEB_ORIGIN (дополнительный origin без завершающего слеша). API учебный, однопользовательский, без авторизации. Не выставляйте его в открытую сеть. CORS не заменяет авторизацию.

## Пример

POST /api/calculate, Content-Type: application/json:

```json
{"name":"Освещение мастерской","reserve":10,"items":[
  {"title":"Монтаж","unit":"ч","quantity":250,"price":120000},
  {"title":"Светильник","unit":"шт.","quantity":100,"price":200000}
]}
```

Количество передаётся в сотых долях, цена в копейках. 2,50 × 1 200 + 1 × 2 000 = 5 000 ₽. Резерв 10% = 500 ₽. Ответ: subtotal 500000, extra 50000, total 550000. Половина копейки округляется вверх для каждой строки, потом для резерва. Итоги клиента не принимаются.

| Метод и путь | Назначение |
|---|---|
| GET /health | Проверка связи |
| POST /api/calculate | Предпросмотр без записи |
| POST /api/estimates | Создать по тому же JSON, получить UUID |
| GET /api/estimates | Список кратких записей |
| GET /api/estimates/{id} | Полная смета |
| PUT /api/estimates/{id} | Заменить из исходных полей |
| DELETE /api/estimates/{id} | Удалить, ответ 204 |

Ограничения: 1–100 позиций, доля резерва 0–100 целых процентов, количество 0,01–10 000, цена 0–10 млн рублей, JSON до 128 КиБ. В ответе на ошибку поле error. Конфликты совместного редактирования не разрешаются: последняя успешная запись заменяет предыдущую.

## Проверки и публикация

Pull Request: Node-тесты и запуск собранного Docker-образа с HTTP-проверкой. При push в main после тестов публикуются две метки образа (latest и SHA) и папка docs в GitHub Pages. Включите Settings → Pages → Source → GitHub Actions, в About задайте сайт Swagger UI. После первого push образа установите видимость пакета Public и проверьте скачивание без входа. Документацию локально можно открыть через `python -m http.server 8000 --directory docs --bind 127.0.0.1` по адресу http://127.0.0.1:8000. Для загрузки Swagger UI нужен доступ к jsDelivr.

Код, тесты, описание OpenAPI и страница Swagger UI подготовлены с помощью ChatGPT.
