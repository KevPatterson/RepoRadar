import "server-only";
import {createCipheriv,createDecipheriv,randomBytes} from "node:crypto";
import {env} from "@/lib/env";
export type EncryptedSecret={version:1;iv:string;tag:string;ciphertext:string};
function key(){const raw=env.TOKEN_ENCRYPTION_KEY;if(!raw)throw new Error("TOKEN_ENCRYPTION_KEY is required");const bytes=/^[a-f0-9]{64}$/i.test(raw)?Buffer.from(raw,"hex"):Buffer.from(raw,"base64");if(bytes.length!==32)throw new Error("TOKEN_ENCRYPTION_KEY must decode to 32 bytes");return bytes;}
export function encryptSecret(value:string):EncryptedSecret{const iv=randomBytes(12);const cipher=createCipheriv("aes-256-gcm",key(),iv);const ciphertext=Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);return {version:1,iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),ciphertext:ciphertext.toString("base64")};}
export function decryptSecret(value:EncryptedSecret){if(value.version!==1)throw new Error("Unsupported encrypted secret version");const decipher=createDecipheriv("aes-256-gcm",key(),Buffer.from(value.iv,"base64"));decipher.setAuthTag(Buffer.from(value.tag,"base64"));return Buffer.concat([decipher.update(Buffer.from(value.ciphertext,"base64")),decipher.final()]).toString("utf8");}
