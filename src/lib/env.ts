import "server-only";
import {z} from "zod";

function emptyToUndefined(value:unknown){
 return typeof value==="string"&&value.trim()===""?undefined:value;
}

const optionalText=z.preprocess(emptyToUndefined,z.string().optional());
const optionalUrl=z.preprocess(emptyToUndefined,z.string().url().optional());

const schema=z.object({
 NEXT_PUBLIC_APP_URL:z.string().url().default("http://localhost:3000"),
 GITHUB_APP_ID:optionalText,
 GITHUB_APP_SLUG:optionalText,
 GITHUB_APP_CLIENT_ID:optionalText,
 GITHUB_APP_CLIENT_SECRET:optionalText,
 GITHUB_APP_PRIVATE_KEY:optionalText,
 GITHUB_WEBHOOK_SECRET:optionalText,
 SESSION_SECRET:optionalText,
 TOKEN_ENCRYPTION_KEY:optionalText,
 BLOB_STORE_ID:optionalText,
 BLOB_READ_WRITE_TOKEN:optionalText,
 CRON_SECRET:optionalText,
 SCHEDULE_SECRET:optionalText,
 MODERATOR_GITHUB_IDS:optionalText,
 AI_SUMMARIES_ENABLED:z.preprocess(emptyToUndefined,z.enum(["true","false"]).default("false")).transform(value=>value==="true"),
 AI_BASE_URL:optionalUrl,
 AI_API_KEY:optionalText,
 AI_MODEL:optionalText,
});

export const env=schema.parse(process.env);
