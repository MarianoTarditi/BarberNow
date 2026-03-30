import { z } from "zod";

const nameSchema = z
  .string()
  .trim()
  .min(5, "Ingresá nombre y apellido.")
  .max(80, "El nombre es demasiado largo.")
  .refine((value) => /\p{L}/u.test(value), "Ingresá un nombre válido.")
  .refine(
    (value) => value.split(/\s+/).filter(Boolean).length >= 2,
    "Ingresá nombre y apellido.",
  );

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Ingresá un email válido.")
  .max(254, "El email es demasiado largo.");

const observationsSchema = z
  .string()
  .trim()
  .max(500, "Las observaciones no pueden superar 500 caracteres.")
  .default("");

const serviceIdSchema = z.string().trim().min(1, "Elegí un servicio.");

const bookingDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Elegí una fecha válida.");

const bookingTimeSchema = z
  .string()
  .trim()
  .regex(/^\d{2}:\d{2}$/, "Elegí un horario válido.");

const combinedPhoneSchema = z
  .string()
  .trim()
  .min(6, "Ingresá el teléfono.")
  .max(32, "El teléfono es demasiado largo.")
  .refine((value) => /^\+?[0-9\s()+-]+$/.test(value), "Ingresá un teléfono válido.")
  .refine((value) => {
    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Ingresá un teléfono válido.");

export const publicBookingFormSchema = z.object({
  serviceId: serviceIdSchema,
  date: bookingDateSchema,
  startTime: bookingTimeSchema,
  customerName: nameSchema,
  customerPhone: combinedPhoneSchema,
  customerEmail: emailSchema,
  observations: observationsSchema,
});

export const publicBookingPayloadSchema = publicBookingFormSchema;

export type PublicBookingFormInput = z.input<typeof publicBookingFormSchema>;
export type PublicBookingPayloadInput = z.input<typeof publicBookingPayloadSchema>;
