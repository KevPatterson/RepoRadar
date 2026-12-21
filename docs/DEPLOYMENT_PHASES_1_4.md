# Despliegue — Fases 1–4

Variables: `NEXT_PUBLIC_APP_URL`; GitHub App `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`; `SESSION_SECRET` (32 bytes o más), `TOKEN_ENCRYPTION_KEY` (32 bytes exactos; base64 o hex); Blob privado `BLOB_STORE_ID` con OIDC o `BLOB_READ_WRITE_TOKEN`; `CRON_SECRET`; `MODERATOR_GITHUB_IDS`; IA opcional `AI_SUMMARIES_ENABLED=true`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`.

Configura el callback `{NEXT_PUBLIC_APP_URL}/api/auth/github/callback` y webhook `{NEXT_PUBLIC_APP_URL}/api/webhooks/github`. El permiso base es Contents/Metadata read; monitorización usa Pull requests, Issues y Actions read; Checks y Rulesets son permisos separados; Dependabot, Code Scanning y Secret Scanning tienen tokens separados para poder mostrar disponibilidad por módulo.

Vercel Cron declara `/api/cron/reconcile` cada 15 minutos. Verifica la frecuencia permitida en tu plan y que `CRON_SECRET` llegue como Authorization Bearer. No se crea Blob Store ni proyecto Vercel automáticamente.

Discord acepta webhooks HTTPS de discord.com / discordapp.com; Telegram requiere bot token y chat ID. Email/push no están conectados. Nunca guardes secretos en git. Rotar la clave de cifrado requiere migrar todos los secretos guardados.
