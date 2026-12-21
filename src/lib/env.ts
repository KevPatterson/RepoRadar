import "server-only";
import {z} from "zod";
const schema=z.object({
 NEXT_PUBLIC_APP_URL:z.string().url().default("http://localhost:3000"),
 GITHUB_APP_ID:z.string().optional(),GITHUB_APP_SLUG:z.string().optional(),GITHUB_APP_CLIENT_ID:z.string().optional(),GITHUB_APP_CLIENT_SECRET:z.string().optional(),GITHUB_APP_PRIVATE_KEY:z.string().optional(),GITHUB_WEBHOOK_SECRET:z.string().optional(),
 SESSION_SECRET:z.string().optional(),TOKEN_ENCRYPTION_KEY:z.string().optional(),BLOB_STORE_ID:z.string().optional(),BLOB_READ_WRITE_TOKEN:z.string().optional(),
 CRON_SECRET:z.string().optional(),SCHEDULE_SECRET:z.string().optional(),MODERATOR_GITHUB_IDS:z.string().optional(),
 AI_SUMMARIES_ENABLED:z.enum(["true","false"]).default("false"),AI_BASE_URL:z.string().url().optional(),AI_API_KEY:z.string().optional(),AI_MODEL:z.string().optional()
});
export const env=schema.parse(process.env);
