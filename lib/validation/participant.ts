import { z } from "zod";
import { isLikelyE164, normalizePhone } from "./phone";

const wishlistItemSchema = z.object({
  item_name: z.string().trim().min(1, "Item name is required").max(200),
  item_url: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || /^https?:\/\/.+/i.test(v), "Enter a valid URL (https://...)"),
  store_hint: z.string().trim().max(200).optional().or(z.literal("")),
  estimated_price: z.coerce.number().min(0).optional(),
});

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

export const participantJoinSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  phone: z
    .string()
    .trim()
    .min(7, "WhatsApp number is required")
    .max(30)
    .transform((v) => normalizePhone(v, "234"))
    .refine((v) => isLikelyE164(v), "Enter a valid phone number (e.g. +2348012345678)"),
  email: z.string().trim().email("Enter a valid email").max(255).optional().or(z.literal("")),
  department: optionalText(120),
  shirt_size: optionalText(40),
  shoe_size: optionalText(40),
  favourite_colours: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  favourite_scents: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  restrictions: optionalText(1000),
  wishlist: z
    .array(wishlistItemSchema)
    .min(1, "Add at least one wishlist item")
    .max(3),
});

export type ParticipantJoinInput = z.infer<typeof participantJoinSchema>;

export type PublicRoom = {
  name: string;
  group_name: string;
  slug: string;
  currency: string;
  budget: number;
  exchange_date: string;
  join_deadline: string;
  rules: string | null;
  status: string;
};
