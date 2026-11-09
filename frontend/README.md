# Frontend

React/Vite skeleton for AutoService.

## Planned screens
- Login/Register
- User: my bookings, create booking
- Moderator/Admin: bookings, status changes
- Admin: services, boxes, users/roles
- Reports + CSV export (staff)

## Mandatory frontend auth behavior
- Send access token as `Authorization: Bearer <token>`.
- On `401`, attempt `POST /api/auth/refresh` once, retry original request; on refresh failure, clear session and redirect to login.
- Never trust client-side role checks for security; backend remains source of truth.

## Setup
```powershell
npm install
npm run dev
```
