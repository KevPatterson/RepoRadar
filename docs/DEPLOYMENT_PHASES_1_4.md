# Despliegue — Fases 1–4

Variables mínimas:
- `NEXT_PUBLIC_APP_URL` URL canónica.
- GitHub App: `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`.
- `SESSION_SECRET` (32 bytes o más) y `TOKEN_ENCRYPTION_KEY` (32 bytes exactos, base64 o hex); deben ser independientes.
- Blob privado: `BLOB_STORE_ID` con OIDC de Vercel, o `BLOB_READ_WRITE_TOKEN` en entornos compatibles.
- `CRON_SECRET` para autorizar invocaciones programadas.
- `MODERATOR_GITHUB_IDS` lista de IDs numéricos.
- IA opcional: `AI_SUMMARIES_ENABLED=true`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`.

Configura callback OAuth `{NEXT_PUBLIC_APP_URL}/api/auth/github/callback` y webhook `{NEXT_PUBLIC_APP_URL}/api/webhooks/github`. El webhook debe usar el mismo `GITHUB_WEBHOOK_SECRET`. El runtime usa permisos de GitHub segmentados entre Core, Monitorización y módulos de Seguridad.

Vercel Cron invoca `/api/cron/reconcile` cada 15 minutos (ver `vercel.json`). Comprueba la frecuencia real permitida por el plan elegido y que `CRON_SECRET` llegue como Authorization Bearer. La app no crea automáticamente Blob Stores ni proyectos Vercel.

Discord acepta webhooks HTTPS de discord.com / discordapp.com; Telegram requiere bot token y chat ID. Las preferencias por usuario activan cada canal después de configurarlo. Email/push no se incluyen.

Los secretos nunca se guardan en git. Ante filtración, revócalos en el proveedor y rótalos. Cambiar la clave de cifrado sin migración hará ilegibles los secretos persistidos.
