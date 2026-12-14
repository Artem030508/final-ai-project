# AutoService — AI Driven Development Final Project

Учебный проект по AI Driven Development (команда 3 человека, 6–8 недель). Тема: **автосервис** — запись клиентов на обслуживание, управление боксами/мастерами, статусами заказов и отчётностью.

## Стек
- **Frontend:** React (Vite)
- **Backend:** Node.js + Express
- **Database:** MySQL
- **Auth:** JWT (access + refresh)

## Структура
```text
.
├── backend/
│   ├── sql/                 # schema/migrations
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── db/
│       ├── middleware/
│       ├── routes/
│       └── services/
├── frontend/
│   └── src/
├── docs/
│   ├── SPEC.md
│   ├── PLAN.md
│   ├── AI_LOG.md
│   ├── AI_REVIEW.md
│   └── prompts/
├── .env.example
├── CONVENTIONS.md
└── README.md
```

## Функции (AutoService)
- Регистрация/вход, роли: `admin`, `moderator`, `user` (клиент).
- Управление справочниками (admin/moderator): боксы/посты, услуги, мастера.
- Создание и просмотр записей на обслуживание (booking): выбор ресурса/бокса, времени, услуги, автомобиля клиента.
- Статусы записи с допустимыми переходами (проверка на backend).
- Защита от двойного бронирования (race condition): транзакция + `SELECT ... FOR UPDATE`.
- JWT: короткий access + refresh, endpoint `/api/auth/refresh`, серверный учёт refresh-токенов.
- Защита от IDOR: клиент видит/меняет только свои записи (кроме ролей с правами).
- Отчёты (SQL): загрузка боксов/мастеров, отмены, выручка/услуги за период; экспорт CSV.

## Обязательные технические требования
1. **Роли и права** — минимум admin/moderator/user; проверки на backend.
2. **JWT access + refresh** — access ~15 мин, refresh ~7 дней; обновление через `/refresh`; refresh хранится/учитывается на сервере.
3. **Race condition** — создание записи в транзакции, блокировка ресурса `SELECT ... FOR UPDATE`, проверка пересечения интервалов, конфликт `409`.
4. **IDOR** — проверка владельца/прав на backend, не доверять данным из URL/клиента.
5. **Статусы** — backend state machine допустимых переходов.
6. **SQL-отчёт** — агрегаты в SQL (`JOIN/GROUP BY/COALESCE`), фильтры дат в `ON` для `LEFT JOIN` при необходимости.
7. **Документация AI-процесса** — `SPEC`, `PLAN`, `AI_LOG` (>=12 записей к защите), `AI_REVIEW`, `docs/prompts/`.

## Быстрый старт (локально)
Требуется Node.js (рекомендуется 20+) и MySQL 8+.

### 1) Настройка окружения
```powershell
Copy-Item .env.example .env
# Заполните DB_*, JWT_* в .env
```

### 2) База данных
```sql
CREATE DATABASE autoservice CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```
Схема БД управляется knex-миграциями (`backend/migrations/`): 1-я создаёт исходные таблицы (users, refresh_tokens, services, boxes, bookings), 2-я — журнал смен статуса `booking_status_history`. Миграции применяются автоматически при старте backend (`migrate.latest` в `src/server.js`) или вручную: `npm run migrate:latest` / `npm run migrate:rollback`. Для MySQL сначала создайте базу (см. выше) и задайте `DB_CLIENT=mysql2` в `.env`.

Демо-данные одной командой (из каталога `backend/`):

```powershell
npm run seed
```

Скрипт сам применяет миграции и идемпотентно заполняет БД: по одному рабочему пользователю каждой роли, 24 бокса, 4 услуги и 36 записей (авто `SEED-001`…`SEED-036`, разные статусы). Повторный запуск не дублирует данные.

| Роль | Email | Пароль |
|---|---|---|
| admin | `admin@autoservice.local` | `Admin123!` |
| moderator | `moderator@autoservice.local` | `Moderator123!` |
| user | `user@autoservice.local` | `User123!` |

Файл `backend/sql/seed.sql` остаётся как необязательный ручной вариант для MySQL (содержит placeholder-хэши паролей).

### 3) Backend
```powershell
cd backend
npm install
npm run check:all   # синтакс-проверка ключевых файлов
npm test            # 27 тестов: unit (state machine) + интеграционные API (права/IDOR, JWT refresh/logout, переходы 409, длительность услуги, конкурентное бронирование) на временной БД
npm run dev
```
API: `http://localhost:4000/api/health`

### 4) Frontend
```powershell
cd frontend
npm install
npm run dev
```
UI: `http://localhost:5173` (Vite). API URL задаётся через `VITE_API_URL` (см. `.env.example`).

### 5) Проверка защиты от race condition (после seed/данных)
Скрипт работает через реальный API: логинится сид-пользователем, берёт первый бокс/услугу и отправляет 10 параллельных `POST /api/bookings` на один слот через `Promise.all`:
```powershell
cd backend
npm run seed   # если БД пустая
node scripts/race-booking-check.mjs   # опционально: node scripts/race-booking-check.mjs "2028-01-01 09:00:00"
```
Ожидание: ровно 1 успешное создание (`201`, код выхода 0), остальные `409 BOOKING_CONFLICT`. Скрипт обращается к API напрямую (без копирования логики бронирования в БД) — проверяется именно приложение.

## API (реализовано в каркасе)
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST/PATCH /api/services`
- `GET /api/boxes?q=<часть названия>&isActive=1|0&page=1&limit=10` — поиск по названию, фильтр по активности, пагинация; ответ `{ data, total, page, limit, totalPages }`. У бокса есть `image_url` (картинка).
- `GET/POST /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/status`
- `GET /api/reports/boxes-load`, `GET /api/reports/boxes-load/export.csv`
- `GET /api/users`, `PATCH /api/users/:id/role` (admin)

## Документы
- Спецификация: [docs/SPEC.md](docs/SPEC.md)
- План: [docs/PLAN.md](docs/PLAN.md)
- Журнал AI: [docs/AI_LOG.md](docs/AI_LOG.md)
- Ревью AI: [docs/AI_REVIEW.md](docs/AI_REVIEW.md)
- Промпты: [docs/prompts/](docs/prompts/)
