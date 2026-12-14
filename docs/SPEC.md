# SPEC — Автосервис (AutoService)

## 1. Цель
Веб-приложение для автосервиса: клиенты записываются на обслуживание, сотрудники управляют боксами/услугами/записями, администратор контролирует роли и получает отчёты. Проект разрабатывается с применением AI-инструментов на всех этапах (планирование, генерация, ревью, исправления).

## 2. Роли и права
| Роль | Возможности |
|---|---|
| `user` (клиент) | Регистрация/вход, управление своими автомобилями (опционально), создание записей, просмотр/отмена только своих записей |
| `moderator` (сотрудник/диспетчер) | Просмотр записей, изменение статусов, управление расписанием/боксами в рамках прав, просмотр отчётов |
| `admin` | Все права moderator + управление пользователями/ролями, справочниками (услуги, боксы, мастера), полный доступ к отчётам/экспорту |

Проверка прав выполняется **только на backend** (middleware + проверки в сервисах/SQL).

## 3. Основные сущности
### users
- `id`, `name`, `email` (unique), `password_hash`, `role` (`admin|moderator|user`), `created_at`.

### refresh_tokens
- `id`, `user_id`, `token_hash`/`token_id`, `expires_at`, `revoked_at`, `created_at`, `replaced_by` (опционально).
- Назначение: серверный учёт refresh-токенов, отзыв/ротация.

### services
- `id`, `name`, `description`, `duration_min`, `price`, `is_active`.

### boxes (ресурсы/посты)
- `id`, `name`, `description`, `is_active`.
- Бокс — ресурс, который нельзя бронировать в пересекающиеся интервалы.

### bookings (записи)
- `id`, `user_id`, `box_id`, `service_id`, `car_info` (марка/модель/номер, текст или отдельная сущность), `start_at`, `end_at`, `status`, `notes`, `created_at`, `updated_at`.
- Статусы: `created`, `confirmed`, `in_progress`, `completed`, `cancelled`.

## 4. Статусы и переходы
| Текущий | Допустимые следующие |
|---|---|
| `created` | `confirmed`, `cancelled` |
| `confirmed` | `in_progress`, `cancelled` |
| `in_progress` | `completed`, `cancelled` |
| `completed` | — |
| `cancelled` | — |

Недопустимый переход: `409 Conflict` (или `400` по договорённости, предпочтительно `409` для бизнес-конфликта).

## 5. Аутентификация (JWT)
- **Access token**: короткоживущий (~15 минут), передаётся в `Authorization: Bearer <token>`.
- **Refresh token**: долгоживущий (~7 дней), используется только на `/api/auth/refresh`.
- При истечении access frontend получает `401`, делает один запрос на refresh, при успехе повторяет исходный запрос; при неуспехе — logout.
- Refresh-токен хранится/учитывается на сервере (таблица `refresh_tokens`), чтобы можно было отозвать токен/сессию. Старый refresh при ротации помечается revoked.

## 6. Race condition (двойное бронирование)
Проблема: два клиента одновременно бронируют один бокс на пересекающийся интервал.

Требование: создание брони выполняется в **одной DB-транзакции**:
1. `START TRANSACTION`.
2. Заблокировать ресурс: `SELECT id FROM boxes WHERE id = ? FOR UPDATE`.
3. Проверить пересечения активных записей (`created/confirmed/in_progress`): `start_at < :new_end AND end_at > :new_start`.
4. Если пересечений нет — `INSERT booking`, `COMMIT`.
5. Если есть — `ROLLBACK`, вернуть `409 Conflict`.

Замечания:
- В Node.js (`mysql2`) все шаги транзакции выполняются на **одном соединении** (`getConnection`), не через `pool.query()` по отдельности.
- В Django — `transaction.atomic()` + `select_for_update()`.
- Интервалы `[start_at, end_at)` не считаются пересечением, если один заканчивается ровно в начале другого.

## 7. Защита от IDOR
- `user_id` владельца берётся из JWT, а не из тела запроса/URL.
- Для пользовательских операций выборка/изменение ограничивается владельцем: `WHERE id = ? AND user_id = ?`.
- Staff/admin могут работать шире, но только после backend-проверки роли.
- Чужой ресурс: `403` или `404` (не раскрывать лишнее).

## 8. API (черновой контракт)
### Auth
- `POST /api/auth/register` — `{name,email,password}`.
- `POST /api/auth/login` — `{email,password}` → `{accessToken, refreshToken, user}`.
- `POST /api/auth/refresh` — refresh → новый access (+ опционально новый refresh при ротации).
- `POST /api/auth/logout` — отзыв refresh.

### Services / Boxes (admin, moderator)
- `GET /api/services`, `POST /api/services`, `PATCH /api/services/:id`.
- `GET /api/boxes`, `POST /api/boxes`, `PATCH /api/boxes/:id`.

### Bookings
- `POST /api/bookings` — создать запись (user; anti-race + anti-IDOR). Тело: `{boxId, serviceId, carInfo, startAt, notes?}` — клиент задаёт услугу и начало, `end_at` сервер вычисляет как `startAt + duration_min` услуги и хранит в записи.
- `GET /api/bookings` — user видит свои; staff — с фильтрами (`dateFrom,dateTo,boxId,status,userId` по правам).
- `GET /api/bookings/:id` — с проверкой прав.
- `PATCH /api/bookings/:id/status` — смена статуса по state machine. Новый статус и строка журнала `booking_status_history` (кто `actor_user_id`, когда `created_at`, запись `booking_id`, `old_status` → `new_status`) пишутся в одной транзакции.
- `GET /api/bookings/status-history` — журнал смен статуса (только admin), свежие первыми; фильтр `?bookingId=`, лимит `?limit=`.
- `PATCH /api/bookings/:id/cancel` — отмена (user — только свою и только допустимый статус).

### Reports (admin, moderator)
- `GET /api/reports/boxes-load?dateFrom=&dateTo=` — загрузка боксов, число записей, отмены.
- `GET /api/reports/services?dateFrom=&dateTo=` — популярность услуг/выручка (по ценам услуг на момент расчёта или зафиксированным полям — уточнить в реализации).
- `GET /api/reports/*/export.csv` — экспорт CSV.

Отчёты строятся SQL-запросами с агрегатами (`COUNT`, `SUM`, `COALESCE`, `GROUP BY`), параметризованными датами.

## 9. Нефункциональные требования
- Валидация входных данных на backend.
- Единый формат ошибок JSON.
- `.env` не коммитится; есть `.env.example`.
- README с инструкцией запуска.
- Минимум базовых тестов/проверок критичных сценариев (рекомендуется: конкурентное бронирование, refresh, IDOR, переходы статусов).

## 10. Критерии готовности
- Реализованы роли, JWT access/refresh, бронирования, защита от race condition и IDOR.
- Есть SQL-отчёт и экспорт.
- Есть `docs/SPEC.md`, `docs/PLAN.md`, `docs/AI_LOG.md` (>=12 записей), `docs/AI_REVIEW.md`, `docs/prompts/`.
- Проект запускается по README.
