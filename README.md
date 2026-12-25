# Кадр — фотогалерея

[Открыть демоверсию](https://am1g0go.github.io/fotogalereya/) · [Запуски Actions](https://github.com/Am1G0GO/fotogalereya/actions)

На Pages работает статическая версия. Введите любое демонстрационное имя, выберите JPEG или PNG до 10 МБ, укажите название и опубликуйте. Откройте карточку, выберите звезду и подтвердите оценку. У «Утра» два учебных голоса, 3 и 5. После пятёрки среднее равно 4,3.

Снимки и голоса остаются в IndexedDB текущего браузера. Имя сохраняется в localStorage. Очистка данных сайта удалит изменения. Другие посетители их не увидят. Учитывайте, что проекты на одном домене Pages разделяют хранилище браузера. Используйте демонстрационные снимки.

Каждый push в main запускает .github/workflows/pages.yml на ubuntu-latest. После теста Django с PostgreSQL раннер проверяет синтаксис JS и публикует только public. Для повторной публикации выберите Actions → Pages → Run workflow.

Локально запустите python -m http.server 8080 -d public. Для проверки интерфейса установите Playwright через npm install --no-save playwright и выполните node smoke.cjs с установленным Edge. По умолчанию тест открывает опубликованный сайт, URL можно задать переменной окружения URL.

## Серверная версия

Для запуска на Linux с Docker Compose направьте домен на сервер, откройте 80 и 443. Поместите сертификат и ключ в tls/fullchain.pem и tls/privkey.pem. Создайте .env с ALLOWED_HOSTS=ваш-домен, SECRET_KEY и POSTGRES_PASSWORD, по одному значению на строку. Для каждого секрета независимо выполните openssl rand -hex 48.

```sh
docker compose build
docker compose up -d --wait db
docker compose run --rm web python manage.py migrate
docker compose run --rm web python manage.py createsuperuser
docker compose run --rm web python manage.py test
docker compose up -d
docker compose ps
```

Откройте HTTPS-адрес сервера. Nginx отдаёт интерфейс и задаёт API на том же домене. Войдите с созданной учётной записью. Галерея изначально пустая. Веб-приложение хранит изображения отдельно от PostgreSQL. Перед обновлением остановите запись, сохраните pg_dump и том media за один период. Для отката восстановите совместимые данные вместе с предыдущей версией кода.

Для подключения Pages к API укажите PAGES_ORIGIN=https://am1g0go.github.io в .env, пересоздайте web и задайте window.API в public/config.js равным HTTPS-адресу API без конечной косой черты. Доверие распространяется на весь origin. Блокировка сторонних cookie может помешать входу и голосованию. Предпочтителен единый домен. Подписанный cookie различает браузеры, после очистки возможен новый голос.

## Демонстрационные снимки

[Лицензия Unsplash](https://unsplash.com/license). Начальные оценки вымышлены.

1. [Источник 1](https://images.unsplash.com/photo-1470770841072-f978cf4d019e)
2. [Источник 2](https://images.unsplash.com/photo-1518837695005-2083093ee35b)
3. [Источник 3](https://images.unsplash.com/photo-1441974231531-c6227db76b6e)
4. [Источник 4](https://images.unsplash.com/photo-1464822759023-fed622ff2c3b)
5. [Источник 5](https://images.unsplash.com/photo-1472214103451-9374bd1c798e)
6. [Источник 6](https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05)
