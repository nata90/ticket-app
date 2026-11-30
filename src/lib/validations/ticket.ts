import { z } from 'zod';

export const ticketTypeEnum = z.enum(['application', 'hardware']);
export const ticketPriorityEnum = z.enum(['low', 'medium', 'high', 'critical']);
export const ticketStatusEnum = z.enum([
  'open',
  'in_progress',
  'pending_user',
  'resolved',
  'closed',
]);

export const createTicketSchema = z
  .object({
    ticket_type: ticketTypeEnum,
    title: z
      .string()
      .trim()
      .min(5, 'Judul masalah minimal 5 karakter')
      .max(150, 'Judul masalah maksimal 150 karakter'),
    subcategory_id: z.string().uuid('Sub-kategori wajib dipilih'),
    priority: ticketPriorityEnum,
    description: z
      .string()
      .trim()
      .min(10, 'Deskripsi masalah minimal 10 karakter')
      .max(5000, 'Deskripsi terlalu panjang'),

    // Field Khusus Aplikasi
    application_id: z.string().uuid().optional().or(z.literal('')),
    app_module: z.string().trim().max(120).optional().or(z.literal('')),
    app_environment: z.string().trim().max(120).optional().or(z.literal('')),
    error_message: z.string().trim().max(3000).optional().or(z.literal('')),

    // Field Khusus Hardware
    hardware_type_id: z.string().uuid().optional().or(z.literal('')),
    location_id: z.string().uuid().optional().or(z.literal('')),
    asset_code: z.string().trim().max(100).optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    if (data.ticket_type === 'application') {
      if (!data.application_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Nama aplikasi wajib dipilih untuk tiket Aplikasi',
          path: ['application_id'],
        });
      }
    } else if (data.ticket_type === 'hardware') {
      if (!data.hardware_type_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Jenis perangkat wajib dipilih untuk tiket Hardware',
          path: ['hardware_type_id'],
        });
      }
      if (!data.location_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Lokasi / ruangan wajib dipilih untuk tiket Hardware',
          path: ['location_id'],
        });
      }
    }
  });

export const updateTicketStatusSchema = z
  .object({
    ticket_id: z.string().uuid(),
    status: z.enum(['in_progress', 'pending_user', 'resolved', 'closed']),
    resolution_summary: z.string().trim().max(3000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'resolved' && (!data.resolution_summary || data.resolution_summary.length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Catatan penyelesaian (minimal 5 karakter) wajib diisi saat menandai Resolved',
        path: ['resolution_summary'],
      });
    }
  });

export const assignTicketSchema = z.object({
  ticket_id: z.string().uuid(),
  assignee_id: z.string().uuid().nullable(),
});

export const triageTicketSchema = z.object({
  ticket_id: z.string().uuid(),
  priority: ticketPriorityEnum,
  ticket_type: ticketTypeEnum,
  subcategory_id: z.string().uuid(),
  clear_assignee_on_transfer: z.boolean().optional(),
});

export const reopenTicketSchema = z.object({
  ticket_id: z.string().uuid(),
  reason: z
    .string()
    .trim()
    .min(5, 'Alasan membuka kembali tiket minimal 5 karakter')
    .max(1000, 'Alasan maksimal 1000 karakter'),
});

export const createCommentSchema = z.object({
  ticket_id: z.string().uuid(),
  body: z
    .string()
    .trim()
    .min(1, 'Isi komentar tidak boleh kosong')
    .max(4000, 'Komentar maksimal 4000 karakter'),
  is_internal: z.boolean().default(false),
});

export const cannedResponseSchema = z.object({
  id: z.string().uuid().optional(),
  title: z
    .string()
    .trim()
    .min(3, 'Judul template minimal 3 karakter')
    .max(120, 'Judul template maksimal 120 karakter'),
  body: z
    .string()
    .trim()
    .min(5, 'Isi template minimal 5 karakter')
    .max(3000, 'Isi template maksimal 3000 karakter'),
  ticket_type: ticketTypeEnum.nullable().optional(),
  is_global: z.boolean().default(false),
});

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
export type AssignTicketInput = z.infer<typeof assignTicketSchema>;
export type TriageTicketInput = z.infer<typeof triageTicketSchema>;
export type CreateCommentInput = z.infer<typeof createCommentSchema>;
export type CannedResponseInput = z.infer<typeof cannedResponseSchema>;
