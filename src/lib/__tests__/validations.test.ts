import { describe, expect, it } from 'vitest';
import { updateSlaSettingsSchema, updateUserRoleSchema } from '@/lib/validations/admin';
import { loginSchema, registerSchema } from '@/lib/validations/auth';
import {
  createTicketSchema,
  reopenTicketSchema,
  updateTicketStatusSchema,
} from '@/lib/validations/ticket';

const SAMPLE_UUID = '11111111-1111-4111-8111-111111111111';
const SAMPLE_UUID_2 = '22222222-2222-4222-8222-222222222222';
const SAMPLE_UUID_3 = '33333333-3333-4333-8333-333333333333';

describe('Auth validation schemas', () => {
  it('validates login credentials', () => {
    expect(
      loginSchema.safeParse({ email: 'user@perusahaan.com', password: 'secret' }).success
    ).toBe(true);
    expect(loginSchema.safeParse({ email: 'invalid-email', password: 'secret' }).success).toBe(
      false
    );
  });

  it('enforces minimum 8-char password and matching confirmation on register', () => {
    const valid = registerSchema.safeParse({
      full_name: 'Titik Garyanti',
      email: 'titikgaryanti@gmail.com',
      password: 'Password123',
      confirm_password: 'Password123',
    });
    expect(valid.success).toBe(true);

    const shortPw = registerSchema.safeParse({
      full_name: 'Titik Garyanti',
      email: 'titikgaryanti@gmail.com',
      password: '123',
      confirm_password: '123',
    });
    expect(shortPw.success).toBe(false);

    const mismatch = registerSchema.safeParse({
      full_name: 'Titik Garyanti',
      email: 'titikgaryanti@gmail.com',
      password: 'Password123',
      confirm_password: 'Password456',
    });
    expect(mismatch.success).toBe(false);
  });
});

describe('Ticket dynamic validation schemas', () => {
  it('requires application_id for application tickets', () => {
    const missingApp = createTicketSchema.safeParse({
      ticket_type: 'application',
      title: 'Error 500 saat export invoice',
      subcategory_id: SAMPLE_UUID,
      priority: 'high',
      description: 'Terjadi error 500 setiap kali menekan tombol export PDF.',
    });
    expect(missingApp.success).toBe(false);

    const validApp = createTicketSchema.safeParse({
      ticket_type: 'application',
      title: 'Error 500 saat export invoice',
      subcategory_id: SAMPLE_UUID,
      priority: 'high',
      description: 'Terjadi error 500 setiap kali menekan tombol export PDF.',
      application_id: SAMPLE_UUID_2,
    });
    expect(validApp.success).toBe(true);
  });

  it('requires hardware_type_id and location_id for hardware tickets', () => {
    const missingLoc = createTicketSchema.safeParse({
      ticket_type: 'hardware',
      title: 'Printer lantai 2 tidak bisa cetak',
      subcategory_id: SAMPLE_UUID,
      priority: 'medium',
      description: 'Lampu indikator printer berkedip merah dan dokumen tertahan di antrean.',
      hardware_type_id: SAMPLE_UUID_2,
    });
    expect(missingLoc.success).toBe(false);

    const validHw = createTicketSchema.safeParse({
      ticket_type: 'hardware',
      title: 'Printer lantai 2 tidak bisa cetak',
      subcategory_id: SAMPLE_UUID,
      priority: 'medium',
      description: 'Lampu indikator printer berkedip merah dan dokumen tertahan di antrean.',
      hardware_type_id: SAMPLE_UUID_2,
      location_id: SAMPLE_UUID_3,
    });
    expect(validHw.success).toBe(true);
  });

  it('requires resolution_summary when marking ticket resolved', () => {
    expect(
      updateTicketStatusSchema.safeParse({
        ticket_id: SAMPLE_UUID,
        status: 'resolved',
      }).success
    ).toBe(false);

    expect(
      updateTicketStatusSchema.safeParse({
        ticket_id: SAMPLE_UUID,
        status: 'resolved',
        resolution_summary: 'Driver printer diinstal ulang dan cetak normal kembali.',
      }).success
    ).toBe(true);
  });

  it('requires reopen reason of at least 5 characters', () => {
    expect(reopenTicketSchema.safeParse({ ticket_id: SAMPLE_UUID, reason: 'ok' }).success).toBe(
      false
    );
    expect(
      reopenTicketSchema.safeParse({
        ticket_id: SAMPLE_UUID,
        reason: 'Kendala masih muncul saat cetak halaman kedua.',
      }).success
    ).toBe(true);
  });
});

describe('Admin validation schemas', () => {
  it('requires team_specialty when role is technician', () => {
    expect(
      updateUserRoleSchema.safeParse({
        user_id: SAMPLE_UUID,
        role: 'technician',
        team_specialty: null,
        department_id: null,
        is_active: true,
      }).success
    ).toBe(false);

    expect(
      updateUserRoleSchema.safeParse({
        user_id: SAMPLE_UUID,
        role: 'technician',
        team_specialty: 'hardware',
        department_id: null,
        is_active: true,
      }).success
    ).toBe(true);
  });

  it('validates SLA settings bounds', () => {
    const valid = updateSlaSettingsSchema.safeParse({
      policies: [
        {
          priority: 'critical',
          first_response_minutes: 15,
          resolution_minutes: 240,
          warning_threshold_percent: 75,
        },
      ],
      auto_close_days: 3,
    });
    expect(valid.success).toBe(true);

    const invalid = updateSlaSettingsSchema.safeParse({
      policies: [
        {
          priority: 'critical',
          first_response_minutes: 1, // terlalu kecil (< 5)
          resolution_minutes: 240,
          warning_threshold_percent: 75,
        },
      ],
      auto_close_days: 0,
    });
    expect(invalid.success).toBe(false);
  });
});
