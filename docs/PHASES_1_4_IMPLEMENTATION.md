# Fases 1–4 — estado de implementación

Este documento registra funcionalidades presentes en la rama de trabajo. **Implementado en código no equivale a fase aceptada.** Los criterios de salida del plan maestro siguen pendientes de pruebas con servicios reales.

## Fase 1 — Core multiusuario
- OAuth de GitHub App, estado aleatorio, sesiones HMAC en cookies HttpOnly y comprobación de sessionVersion.
- Identidad RepoRadar UUID separada del ID/login público de GitHub.
- Tokens de usuario y refresh tokens cifrados AES-256-GCM.
- Índice de instalaciones asociado a múltiples usuarios.
- Importación de repositorios desde instalaciones accesibles; tenant path privado por usuario.
- Sincronización manual y programada de metadatos, commits recientes, releases y tags.
- Cronología privada, lectura/guardado de eventos, exportación, desconexión y borrado de cuenta.
- Reconciliación con cursor y lock temporal.

Pendiente de validación: GitHub App real, refresh lifecycle, Blob privado, aislamiento con dos cuentas, escrituras ETag concurrentes, persistencia entre deployments y borrado completo.

## Fase 2 — Monitorización y seguridad
- Pull requests, Issues y workflow runs de GitHub Actions.
- Consultas separadas para Dependabot, Code Scanning y Secret Scanning usando scopes independientes.
- Webhook HMAC validado sobre el cuerpo original, delivery dedupe y eventos idempotentes.
- Favoritos, tags, notas, tipos de evento silenciados, colecciones privadas y analítica de eventos observados.
- Errores de permisos/rate limits no se muestran como cero alertas.

Pendiente: webhooks duplicados y fuera de orden, permisos reales por módulo, rate limits y fallos/reintentos.

## Fase 3 — Discover y comunidad
- Publicación voluntaria de perfiles y colecciones de repositorios públicos propios.
- Proyecciones allowlist separadas del documento privado.
- Discover, fichas públicas, colecciones, perfiles, insignia SVG y API de reportes.
- Rate-limit de reportes y cola de moderación solo para GitHub IDs configurados.

Pendiente: inspección de no divulgación de datos privados, retirada/caché, acciones de moderación y límites antiabuso.

## Fase 4 — Inteligencia e integraciones
- Comparación de refs.
- Heurística de inactividad a partir de `pushed_at`; sin dato = desconocido.
- Inventario limitado de manifiestos; no instala ni ejecuta código.
- IA opcional con consentimiento personal y configuración global; envía mensajes de commits/notas de releases, no el código fuente.
- Notificaciones opcionales Discord/Telegram con credenciales cifradas.
- API pública v1 de proyecciones y CLI; GitLab/Bitbucket solo seam/evaluación.

Diferido: Email/push sin proveedor; adaptadores GitLab/Bitbucket no implementados; análisis de dependencias no es SBOM certificado ni scanner; IA desactivada por defecto.

## Criterio de salida
No declarar una fase aceptada hasta ejecutar y documentar sus pruebas. El operador debe configurar credenciales/recursos fuera del repositorio.
