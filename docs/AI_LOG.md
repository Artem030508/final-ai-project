# AI_LOG — AutoService

Журнал использования AI в проекте. Заполняется по ходу работы (цель: >= 12 содержательных записей к защите).  
Формат записи: дата/этап, инструмент/модель (если известно), задача, промпт/контекст (кратко), результат, что проверено/исправлено вручную.

## Записи

| # | Дата | Этап | Инструмент | Задача | Промпт/контекст (кратко) | Результат | Проверка/исправления |
|---:|---|---|---|---|---|---|---|
| 1 | 2026-11-09 | 1. Проектирование | AI coding assistant | Изучить PDF с требованиями СРС | Прочитать PDF и выделить функции/тех. требования | Извлечены ключевые требования: роли, JWT, race condition, IDOR, отчёты, docs/prompts | Сверено с исходным PDF; учтены артефакты кодировки текста |
| 2 | 2026-11-09 | 1. Проектирование | AI coding assistant | Выбрать тему и подготовить структуру проекта | Тема “Автосервис”, создать папки/файлы и описать функции + обязательные тех. требования | Созданы `README`, `docs/SPEC`, `docs/PLAN`, каркас папок backend/frontend/docs, `.env.example`, conventions | Требуется командная валидация scope и доработка схемы/API перед реализацией |
| 3 | 2026-11-09 | 2. Разработка (backend) | AI coding assistant | Реализовать auth/справочники/улучшить бронирования | Продолжить проект: JWT register/login/refresh/logout, server-side refresh tokens, services/boxes CRUD, booking IDOR/status guards | Добавлены `authService`, auth routes/controller, `services`/`boxes` routes, обновлены `app`, bookings controller/routes | `node --check` пройден для ключевых backend файлов; нужна интеграционная проверка с MySQL |
| 4 | 2026-11-09 | 2. Разработка (frontend) | AI coding assistant | Создать React/Vite каркас с auth flow | Добавить минимальный UI: login/register, bookings, reports, API client 401→refresh | Добавлены `frontend/src` (api/auth context/pages), Vite config, index.html, styles | Требуется `npm install`/`npm run dev` и проверка против запущенного API |
| 5 | 2026-11-09 | 2. Доработка безопасности/админ | AI coding assistant | Добавить валидацию, admin users route, race-check script | Усилить входные данные, добавить `/api/users` (admin role management), seed/race script, frontend datetime normalization | Добавлены `services/validate.js`, `routes/users.js`, `backend/sql/seed.sql`, `backend/scripts/race-booking-check.mjs`, обновлён `bookingService` | `node --check` для обновлённых файлов; интеграция/БД не запускались (mysql CLI отсутствует) |
| 6 | 2026-11-09 | 2. Инфраструктура + интеграционные подготовки | AI coding assistant | Установить зависимости и добавить валидацию/тесты | `npm install` backend/frontend, добавить `validators.js`, усилить auth/booking валидацию, подготовить скрипты запуска | Зависимости установлены, добавлены валидаторы, unit-тест состояния проверен (`2/2`), race-check без БД даёт ECONNREFUSED как ожидалось | Интеграция с MySQL не проведена (нет сервера) |
| 7 | 2026-11-09 | 3. Запуск и тестирование (SQLite) | AI coding assistant | Запустить проект локально без MySQL | Настроить SQLite адаптер, применить схему, запустить backend/frontend | Backend/frontend запущены, auth/register/login/me/refresh/logout работают, bookings с IDOR, двойная бронь → 409, отчёты/роли админа работают | SQLite-адаптер реализован для тестирования, MySQL пул сохранён |
| 8 | 2026-11-09 | 3. Тестирование защит | AI coding assistant | Проверить race condition и переходы статусов | Конкурентные попытки бронирования через скрипт | Один слот забронирован успешно, дубли → 409; переходы статусов валидируются state machine | Подтверждено на практике в SQLite |
| 9 | 2026-11-09 | 3. UI/UX доработка | AI coding assistant | Улучшить фронт под требования | Добавить страницы управления услугами/боксами для персонала, показать цены/длительность | Расширен UI, добавлены роуты админки/каталога | Интегрировано с существующими API |
| 10 | | | | | | | |
| 11 | | | | | | | |
| 12 | | | | | | | |

## Шаблон подробной записи (при необходимости)
```md
### Запись N — YYYY-MM-DD
- Этап:
- Инструмент/модель:
- Участник:
- Цель:
- Контекст/промпт:
- Что получил:
- Что принято:
- Что исправлено вручную:
- Как проверено:
```
