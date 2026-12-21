import { z } from "zod";
export const repositoryIdSchema = z.string().min(1).max(128);
export const repositorySlugSchema = z.string().regex(/^[^/\s]+\/[^/\s]+$/);
export const trackedRepositorySchema = z.object({ schemaVersion: z.literal(1), userId: z.string().uuid(), repositoryId: repositoryIdSchema, fullName: repositorySlugSchema, visibility: z.enum(["public", "private"]), enabled: z.boolean(), createdAt: z.string().datetime(), updatedAt: z.string().datetime() });
export type TrackedRepository = z.infer<typeof trackedRepositorySchema>;
