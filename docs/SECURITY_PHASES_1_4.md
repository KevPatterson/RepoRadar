# Modelo de seguridad

## Tenant isolation
La cookie de sesión contiene un subject UUID opaco, versión y expiración bajo HMAC. Cada lectura comprueba `sessionVersion` contra el perfil privado. Los endpoints toman el tenant de la sesión, no del body. Los documentos viven en `rr/v1/users/{userId}`.

## Secrets
OAuth tokens, refresh tokens, Discord webhooks y Telegram bot tokens se cifran con AES-256-GCM. Token encryption y session signing keys son independientes. Los installation tokens son efímeros y se piden por permiso scoped.

## Webhooks
La firma HMAC SHA-256 se comprueba sobre el cuerpo crudo antes de parsear el JSON. Delivery IDs impiden procesar dos veces la misma entrega; los eventos tienen IDs estables para deduplicar polling y webhook.

## Public projections
El contenido público se construye por allowlist solo tras acción explícita del propietario. La vista pública no consulta documentos privados. Las colecciones rechazan repositorios privados; despublicar elimina la proyección y conserva el documento privado.

## Moderation
La cola se restringe a GitHub user IDs configurados. El rate limit diario almacena HMAC(ip + día), no una IP en claro. No sustituye un sistema de abuso/retención para alta escala.

## Limitaciones
Blob ofrece escrituras condicionales individuales, no transacciones entre documentos. Metadatos guardados se protegen por el control de acceso del Blob privado, no cifrado de campo. Los flujos compuestos deben probarse frente a fallos parciales; la implementación no representa una certificación externa.
