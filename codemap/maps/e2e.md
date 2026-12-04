# Code Map — e2e

<!-- Сгенерировано автоматически командой `map` скилла code-markup (node "<BASE_DIR>/scripts/cli.ts" map). Не редактировать вручную: пересобирается из маркеров в исходниках. -->

Модулей: 2.

## Модули

| Модуль | Файл | Роль | Назначение | Зависит от |
|---|---|---|---|---|
| M-E2E-CHAT-SCENARIO | `e2e/chat.spec.ts` | TEST | Сквозные сценарии чата с passkey-авторизацией | M-FRONT-AUTH-VIEW, M-FRONT-CHAT-VIEW, M-E2E-HELPERS |
| M-E2E-HELPERS | `e2e/helpers.ts` | TEST | Общие помощники e2e: вход по recovery-коду и подготовка авторизованной страницы | M-FRONT-AUTH-VIEW |
