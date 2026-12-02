import { z } from 'zod';

const contact = z.string().trim().min(3).max(254);
export const registerBody = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().optional(),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
  password: z.string().min(10).max(72)
}).strict().refine(value => Boolean(value.email || value.phone), { path: ['email'], message: 'Email or phone is required' });
export const loginBody = z.object({ contact, password: z.string().min(1) }).strict();
export const emptyBody = z.object({}).strict();
export const emptyQuery = z.object({}).strict();
export const emptyParams = z.object({}).strict();
