import {createHash} from "node:crypto";

export const ACTIVITY_EVENT_TYPES=[
 "commit",
 "release",
 "tag",
 "pull_request",
 "issue",
 "workflow_run",
 "security_alert",
 "repository_metadata",
] as const;

export type ActivityEventType=(typeof ACTIVITY_EVENT_TYPES)[number];

export function isActivityEventType(value:unknown):value is ActivityEventType{
 return typeof value==="string"&&(ACTIVITY_EVENT_TYPES as readonly string[]).includes(value);
}

/**
 * Identificador estable de un evento para deduplicar polling y webhook.
 * Debe coincidir con la validación de 40 caracteres hexadecimales de la API.
 */
export function activityEventId(repositoryId:number,type:ActivityEventType,sourceId:string){
 return createHash("sha1").update(String(repositoryId)+":"+type+":"+sourceId).digest("hex");
}
