# Сметная · API

Сервер для расчёта и хранения смет. [Swagger UI](https://miltsevandrey.github.io/estimate-api/) · [Отчёт](REPORT.md)

```sh
docker run --rm -p 127.0.0.1:8080:8080 -v estimate-data:/data ghcr.io/miltsevandrey/estimate-api:latest
```

[Проверка API](http://127.0.0.1:8080/health). Тесты на Node.js 24 — `npm test`.
