# Prompts / Sessions

Папка для сохранённых промптов и экспортов AI-сессий (требование СРС).

## Правила
- Сохранять значимые промпты/сессии по ходу проекта, не в конце.
- Имена файлов: `YYYY-MM-DD-short-topic.ext` (например, `2026-11-09-spec-autoservice.md`).
- Не включать секреты (`.env`, токены, пароли, приватные ключи). При необходимости маскировать.

## Aider (пример)
```yaml
# .aider.conf.yml
gitignore: false
chat-history-file: docs/prompts/aider.chat.history.md
input-history-file: docs/prompts/aider.input.history
```

## OpenCode (пример)
```powershell
opencode session list
opencode export <sessionID> > docs/prompts/2026-11-09-session.json
```

## Текущие артефакты
- `2026-11-09-project-bootstrap.md` — начальный промпт/результат создания каркаса (добавить командой).
