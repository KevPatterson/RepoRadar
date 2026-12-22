# Modelo de seguridad

## Tenant isolation
La cookie de sesión contiene un subject UUID opaco, versión y expiración bajo HMAC. Cada lectura comprueba `sessionVersion` contra el perfil privado. Los endpoints toman el tenant de la sesión, no del body. Los documentos viven en `rr/v1/users/{userId}`. La exportación omite credenciales cifradas y claves; el borrado de cuenta recorre solo objetos del tenant y proyecciones propias.

## Secrets
OAuth tokens, refresh tokens, Discord webhooks y Telegram bot tokens se cifran con AES-256-GCM. Token encryption y session signing keys son independientes. Los installation tokens son efímeros y se piden por permiso scoped. La desconexión intenta revocar el token en GitHub y elimina la conexión local aunque la revocación falle.

## CSRF y sesión
Las operaciones mutantes exigen `Origin` del mismo origen o `Sec-Fetch-Site: same-origin`. El estado OAuth se compara en tiempo constante y se consume una sola vez. El logout incrementa `sessionVersion` con control de concurrencia y borra la cookie.

## Webhooks
La firma HMAC SHA-256 se comprueba sobre el cuerpo crudo antes de parsear el JSON; se rechazan cuerpos mayores de 5 MB. Delivery IDs impiden procesar dos veces la misma entrega; los eventos tienen IDs estables para deduplicar polling y webhook. Los eventos eliminados de instalación o repositorio detienen el seguimiento correspondiente.

## Public projections
El contenido público se construye por allowlist solo tras acción explícita del propietario. La vista pública no consulta documentos privados. Las colecciones rechazan repositorios privados y no permiten apropiarse de un proyecto publicado por otra cuenta; despublicar elimina la proyección y conserva el documento privado. Las respuestas públicas usan `Cache-Control: no-store` para que la retirada no quede oculta por caché compartida.

## Errores y entradas
Los errores de dominio se traducen a códigos HTTP seguros sin exponer mensajes internos, con `Cache-Control: no-store`. Los cuerpos se validan con Zod (esquemas estrictos donde aplica), los identificadores numéricos con `Number.isSafeInteger` y las URLs de GitHub/insignias se sanean antes de devolverlas.

## IA e integraciones externas
Los resúmenes IA requieren consentimiento explícito y configuración global. El endpoint debe ser HTTPS (salvo localhost en desarrollo), se limita el tamaño de respuesta y se redactan secretos aparentes en la evidencia enviada. Las notificaciones externas validan destinos permitidos y registran el último resultado best-effort sin exponer tokens.

## Moderation
La cola se restringe a GitHub user IDs configurados. El rate limit diario almacena HMAC(ip + día), no una IP en claro, y se actualiza con reintentos/ETag. No sustituye un sistema de abuso/retención para alta escala.

## Limitaciones
Blob ofrece escrituras condicionales individuales, no transacciones entre documentos. Metadatos guardados se protegen por el control de acceso del Blob privado, no cifrado de campo. Los flujos compuestos deben probarse frente a fallos parciales; la implementación no representa una certificación externa.
