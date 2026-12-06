import { z } from 'zod';

const organizationId = z.string().cuid().optional();

export const savedProfilesQuerySchema = z.object({
  organizationId,
  take: z.coerce.number().int().min(1).max(50).default(20),
  skip: z.coerce.number().int().min(0).default(0),
});
export type SavedProfilesQueryDto = z.infer<typeof savedProfilesQuerySchema>;

export const organizationQuerySchema = z.object({ organizationId });
export type OrganizationQueryDto = z.infer<typeof organizationQuerySchema>;

export const createShortlistSchema = z.object({
  organizationId,
  name: z.string().trim().min(2).max(60),
});
export type CreateShortlistDto = z.infer<typeof createShortlistSchema>;

export const renameShortlistSchema = z.object({
  name: z.string().trim().min(2).max(60),
});
export type RenameShortlistDto = z.infer<typeof renameShortlistSchema>;

export const addShortlistItemSchema = z.object({
  profileId: z.string().cuid(),
  note: z.string().trim().max(500).optional(),
});
export type AddShortlistItemDto = z.infer<typeof addShortlistItemSchema>;
