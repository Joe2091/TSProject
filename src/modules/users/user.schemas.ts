import { z } from 'zod';
import type { User } from './user.ts';

export const userParamsSchema = z.object({ id: z.uuid() });

export const listUsersQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const createUserBodySchema = z.object({
  email: z.email().max(254),
  name: z.string().trim().min(1).max(100),
});

export const updateUserBodySchema = createUserBodySchema
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Provide at least one field to update');

export const userResponseSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const userListResponseSchema = z.object({
  items: z.array(userResponseSchema),
  total: z.number().int(),
});

/** Chooses what clients see, so a new internal field is not exposed by accident. */
export function toUserResponse(user: User): z.infer<typeof userResponseSchema> {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
