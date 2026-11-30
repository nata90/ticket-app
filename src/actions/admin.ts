'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import {
  masterApplicationSchema,
  masterDepartmentSchema,
  masterHardwareTypeSchema,
  masterLocationSchema,
  masterSubcategorySchema,
  updateSlaSettingsSchema,
  updateUserRoleSchema,
  type UpdateSlaSettingsInput,
  type UpdateUserRoleInput,
} from '@/lib/validations/admin';
import type { ActionResult } from '@/types/database';

async function requireAdmin() {
  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || profile.role !== 'admin') {
    return null;
  }
  return profile;
}

export async function updateUserRoleAction(input: UpdateUserRoleInput): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) {
    return { success: false, error: 'Akses ditolak. Hanya Admin yang diizinkan.' };
  }

  const parsed = updateUserRoleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data pengguna tidak valid.',
    };
  }

  if (parsed.data.user_id === admin.id && (!parsed.data.is_active || parsed.data.role !== 'admin')) {
    return {
      success: false,
      error: 'Anda tidak dapat menonaktifkan atau menurunkan role akun Admin Anda sendiri.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      role: parsed.data.role,
      team_specialty: parsed.data.role === 'technician' ? parsed.data.team_specialty : null,
      department_id: parsed.data.department_id,
      is_active: parsed.data.is_active,
    })
    .eq('id', parsed.data.user_id);

  if (error) {
    return { success: false, error: 'Gagal memperbarui pengguna: ' + error.message };
  }

  revalidatePath('/admin/users');
  revalidatePath('/tickets');
  return { success: true, message: 'Role & akses pengguna berhasil diperbarui.' };
}

export async function upsertApplicationAction(input: {
  id?: string;
  name: string;
  code?: string;
  description?: string;
  is_active: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = masterApplicationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    code: parsed.data.code || null,
    description: parsed.data.description || null,
    is_active: parsed.data.is_active,
  };

  const { error } = parsed.data.id
    ? await supabase.from('applications').update(payload).eq('id', parsed.data.id)
    : await supabase.from('applications').insert(payload);

  if (error) {
    return { success: false, error: 'Gagal menyimpan aplikasi: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/tickets/new');
  return { success: true, message: 'Data aplikasi berhasil disimpan.' };
}

export async function upsertHardwareTypeAction(input: {
  id?: string;
  name: string;
  description?: string;
  is_active: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = masterHardwareTypeSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    is_active: parsed.data.is_active,
  };

  const { error } = parsed.data.id
    ? await supabase.from('hardware_types').update(payload).eq('id', parsed.data.id)
    : await supabase.from('hardware_types').insert(payload);

  if (error) {
    return { success: false, error: 'Gagal menyimpan jenis hardware: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/tickets/new');
  return { success: true, message: 'Data jenis hardware berhasil disimpan.' };
}

export async function upsertLocationAction(input: {
  id?: string;
  name: string;
  building_floor?: string;
  is_active: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = masterLocationSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    building_floor: parsed.data.building_floor || null,
    is_active: parsed.data.is_active,
  };

  const { error } = parsed.data.id
    ? await supabase.from('locations').update(payload).eq('id', parsed.data.id)
    : await supabase.from('locations').insert(payload);

  if (error) {
    return { success: false, error: 'Gagal menyimpan lokasi: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/tickets/new');
  return { success: true, message: 'Data lokasi berhasil disimpan.' };
}

export async function upsertDepartmentAction(input: {
  id?: string;
  name: string;
  is_active: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = masterDepartmentSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const supabase = await createClient();
  const payload = {
    name: parsed.data.name,
    is_active: parsed.data.is_active,
  };

  const { error } = parsed.data.id
    ? await supabase.from('departments').update(payload).eq('id', parsed.data.id)
    : await supabase.from('departments').insert(payload);

  if (error) {
    return { success: false, error: 'Gagal menyimpan departemen: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/register');
  return { success: true, message: 'Data departemen berhasil disimpan.' };
}

export async function upsertSubcategoryAction(input: {
  id?: string;
  ticket_type: 'application' | 'hardware';
  name: string;
  is_active: boolean;
}): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = masterSubcategorySchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const supabase = await createClient();
  const payload = {
    ticket_type: parsed.data.ticket_type,
    name: parsed.data.name,
    is_active: parsed.data.is_active,
  };

  const { error } = parsed.data.id
    ? await supabase.from('ticket_subcategories').update(payload).eq('id', parsed.data.id)
    : await supabase.from('ticket_subcategories').insert(payload);

  if (error) {
    return { success: false, error: 'Gagal menyimpan sub-kategori: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/tickets/new');
  return { success: true, message: 'Data sub-kategori berhasil disimpan.' };
}

type MasterTableName =
  | 'applications'
  | 'hardware_types'
  | 'locations'
  | 'departments'
  | 'ticket_subcategories';

export async function toggleMasterItemActiveAction(
  table: MasterTableName,
  id: string,
  nextActive: boolean
): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const supabase = await createClient();
  const { error } = await supabase.from(table).update({ is_active: nextActive }).eq('id', id);

  if (error) {
    return { success: false, error: 'Gagal mengubah status aktif: ' + error.message };
  }

  revalidatePath('/admin/master-data');
  revalidatePath('/tickets/new');
  return {
    success: true,
    message: nextActive ? 'Item berhasil diaktifkan.' : 'Item dinonaktifkan (soft-delete).',
  };
}

export async function updateSlaSettingsAction(
  input: UpdateSlaSettingsInput
): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { success: false, error: 'Akses ditolak.' };

  const parsed = updateSlaSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Pengaturan SLA tidak valid.',
    };
  }

  const supabase = await createClient();

  for (const policy of parsed.data.policies) {
    const { error } = await supabase.from('sla_policies').upsert(
      {
        priority: policy.priority,
        first_response_minutes: policy.first_response_minutes,
        resolution_minutes: policy.resolution_minutes,
        warning_threshold_percent: policy.warning_threshold_percent,
      },
      { onConflict: 'priority' }
    );
    if (error) {
      return {
        success: false,
        error: `Gagal menyimpan kebijakan SLA ${policy.priority}: ${error.message}`,
      };
    }
  }

  const { error: settingErr } = await supabase.from('system_settings').upsert(
    {
      key: 'auto_close_days',
      value: String(parsed.data.auto_close_days),
    },
    { onConflict: 'key' }
  );

  if (settingErr) {
    return { success: false, error: 'Gagal menyimpan durasi auto-close: ' + settingErr.message };
  }

  revalidatePath('/admin/sla');
  return { success: true, message: 'Konfigurasi SLA dan Auto-Close berhasil disimpan.' };
}
