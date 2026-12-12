import { z } from "zod";

export const currencySchema = z.enum(["NGN", "USD", "GBP", "EUR", "CAD", "GHS", "ZAR"]);

export const createRoomSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    group_name: z.string().trim().min(2).max(120),
    budget: z.coerce.number().min(0),
    currency: currencySchema.default("NGN"),
    exchange_date: z.coerce.date(),
    join_deadline: z.coerce.date(),
    rules: z.string().trim().max(5000).optional().or(z.literal("")),
    organiser_participates: z.boolean().default(false),
    blind_mode: z.boolean().default(true),
  })
  .refine((v) => v.join_deadline <= v.exchange_date, {
    message: "Joining deadline cannot be later than the exchange date",
    path: ["join_deadline"],
  });

export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const roomStatusSchema = z.enum(["DRAFT", "OPEN", "LOCKED", "DRAWN", "COMPLETED", "CANCELLED"]);

export const updateRoomSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  group_name: z.string().trim().min(2).max(120).optional(),
  budget: z.coerce.number().min(0).optional(),
  currency: currencySchema.optional(),
  exchange_date: z.coerce.date().optional(),
  join_deadline: z.coerce.date().optional(),
  rules: z.string().trim().max(5000).optional().nullable().or(z.literal("")),
  status: roomStatusSchema.optional(),
});

export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
