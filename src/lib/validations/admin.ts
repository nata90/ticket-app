import { z } from 'zod';
import { ticketPriorityEnum, ticketTypeEnum } from './ticket';

export const userRoleEnum = z.enum(['requester', 'technician', 'admin']);
export const teamSpecialtyEnum = z.enum(['application', 'hardware', 'both']);

export const updateUserRoleSchema = z
  .object({
    user_id: z.string().uuid(),
    role: userRoleEnum,
    team_specialty: teamSpecialtyEnum.nullable(),
    department_id: z.string().uuid().nullable(),
    is_active: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.role === 'technician' && !data.team_specialty) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Spesialisasi tim wajib dipilih untuk role Technician',
        path: ['team_specialty'],
      });
    }
  });

export const masterApplicationSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nama aplikasi minimal 2 karakter').max(120),
  code: z.string().trim().max(30).optional().or(z.literal('')),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const masterHardwareTypeSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nama perangkat minimal 2 karakter').max(120),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const masterLocationSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nama lokasi minimal 2 karakter').max(120),
  building_floor: z.string().trim().max(120).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export const masterDepartmentSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Nama departemen minimal 2 karakter').max(120),
  is_active: z.boolean().default(true),
});

export const masterSubcategorySchema = z.object({
  id: z.string().uuid().optional(),
  ticket_type: ticketTypeEnum,
  name: z.string().trim().min(2, 'Nama sub-kategori minimal 2 karakter').max(120),
  is_active: z.boolean().default(true),
});

export const slaPolicySchema = z.object({
  priority: ticketPriorityEnum,
  first_response_minutes: z.coerce
    .number()
    .int()
    .min(5, 'Minimal 5 menit')
    .max(43200, 'Maksimal 30 hari'),
  resolution_minutes: z.coerce
    .number()
    .int()
    .min(15, 'Minimal 15 menit')
    .max(86400, 'Maksimal 60 hari'),
  warning_threshold_percent: z.coerce
    .number()
    .int()
    .min(10, 'Minimal 10%')
    .max(99, 'Maksimal 99%'),
});

export const updateSlaSettingsSchema = z.object({
  policies: z.array(slaPolicySchema).min(1),
  auto_close_days: z.coerce
    .number()
    .int()
    .min(1, 'Minimal 1 hari')
    .max(90, 'Maksimal 90 hari'),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type UpdateSlaSettingsInput = z.infer<typeof updateSlaSettingsSchema>;
