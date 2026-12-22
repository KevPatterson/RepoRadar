import "server-only";
import {GitHubApiError} from "@/server/github/http";

const NO_STORE={"Cache-Control":"no-store"};

const BAD_REQUEST=new Set([
 "PUBLIC_COLLECTION_REQUIRES_PROJECTS",
 "COLLECTION_REPOSITORY_NOT_OWNED",
 "PUBLIC_COLLECTION_CONTAINS_PRIVATE_REPOSITORY",
 "PRIVATE_REPOSITORY_CANNOT_BE_PUBLISHED",
 "INVALID_REPOSITORY_ID",
 "INVALID_INSTALLATION_ID",
 "INVALID_EVENT_TYPE",
 "INVALID_EVENT_SOURCE",
 "INVALID_COMPARE_REFS",
]);

const NOT_FOUND=new Set([
 "REPOSITORY_NOT_FOUND",
 "COLLECTION_NOT_FOUND",
 "PROFILE_NOT_FOUND",
 "EVENT_NOT_FOUND",
 "PRIVATE_OBJECT_NOT_FOUND",
 "REPOSITORY_NOT_TRACKED",
]);

const CONFLICT=new Set([
 "PROJECT_PUBLISHED_BY_ANOTHER_OWNER",
 "UNPUBLISH_COLLECTION_BEFORE_DELETE",
 "PRIVATE_OBJECT_CONFLICT",
 "GITHUB_TOKEN_REFRESH_CONFLICT",
 "DELIVERY_BUSY",
]);

const RATE_LIMITED=new Set([
 "REPORT_RATE_LIMITED",
]);

const UNAUTHORIZED=new Set([
 "UNAUTHENTICATED",
 "GITHUB_NOT_CONNECTED",
 "GITHUB_REAUTH_REQUIRED",
]);

const FORBIDDEN=new Set([
 "INVALID_ORIGIN",
 "FORBIDDEN",
 "AI_CONSENT_REQUIRED",
]);

const UNAVAILABLE=new Set([
 "AI_PROVIDER_NOT_CONFIGURED",
 "REPORTING_NOT_CONFIGURED",
]);

const UPSTREAM=new Set([
 "AI_PROVIDER_REQUEST_FAILED",
 "AI_PROVIDER_EMPTY_RESPONSE",
]);

function fail(error:string,status:number){
 return Response.json({error},{status,headers:NO_STORE});
}

/**
 * Traduce errores de dominio a respuestas HTTP seguras.
 * Nunca devuelve mensajes internos ni detalles de proveedores.
 */
export function jsonError(error:unknown){
 if(error instanceof GitHubApiError){
  const status=error.code==="unauthorized"?401:error.code==="forbidden"?403:error.code==="not_found"?404:error.code==="rate_limited"?429:502;
  return fail(error.code,status);
 }
 if(error instanceof Error){
  const code=error.message;
  if(UNAUTHORIZED.has(code))return fail(code.toLowerCase(),401);
  if(RATE_LIMITED.has(code))return fail(code.toLowerCase(),429);
  if(FORBIDDEN.has(code))return fail(code==="INVALID_ORIGIN"?"invalid_origin":code.toLowerCase(),403);
  if(NOT_FOUND.has(code))return fail(code==="REPOSITORY_NOT_TRACKED"?"repository_not_tracked":"not_found",404);
  if(BAD_REQUEST.has(code))return fail(code.toLowerCase(),400);
  if(CONFLICT.has(code))return fail(code.toLowerCase(),409);
  if(UNAVAILABLE.has(code))return fail(code.toLowerCase(),503);
  if(UPSTREAM.has(code))return fail(code.toLowerCase(),502);
  if(code==="AI_ENDPOINT_MUST_USE_HTTPS")return fail("ai_endpoint_invalid",400);
  if(code==="USER_NOT_FOUND")return fail("unauthenticated",401);
  if(code==="PRIVATE_OBJECT_NOT_FOUND")return fail("not_found",404);
 }
 return fail("request_failed",500);
}
