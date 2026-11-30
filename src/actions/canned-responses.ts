'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import { cannedResponseSchema, type CannedResponseInput } from '@/lib/validations/ticket';
import type { ActionResult } from '@/types/database';

export async function upsertCannedResponseAction(
  input: CannedResponseInput
): Promise<ActionResult> {
  const parsed = cannedResponseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data template balasan tidak valid.',
    };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || (profile.role !== 'technician' && profile.role !== 'admin')) {
    return { success: false, error: 'Hanya Teknisi dan Admin yang dapat mengelola template balasan.' };
  }

  const isGlobal = profile.role === 'admin' ? parsed.data.is_global : false;
  const supabase = await createClient();

  if (parsed.data.id) {
    const { error } = await supabase
      .from('canned_responses')
      .update({
        title: parsed.data.title,
        body: parsed.data.body,
        ticket_type: parsed.data.ticket_type ?? null,
        is_global: isGlobal,
      })
      .eq('id', parsed.data.id);

    if (error) {
      return { success: false, error: 'Gagal memperbarui template: ' + error.message };
    }
  } else {
    const { error } = await supabase.from('canned_responses').insert({
      title: parsed.data.title,
      body: parsed.data.body,
      ticket_type: parsed.data.ticket_type ?? null,
      is_global: isGlobal,
      created_by: profile.id,
    });

    if (error) {
      return { success: false, error: 'Gagal menambah template: ' + error.message };
    }
  }

  revalidatePath('/canned-responses');
  return {
    success: true,
    message: parsed.data.id ? 'Template berhasil diperbarui.' : 'Template baru berhasil dibuat.',
  };
}

export async function deleteCannedResponseAction(id: string): Promise<ActionResult> {
  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || (profile.role !== 'technician' && profile.role !== 'admin')) {
    return { success: false, error: 'Tidak memiliki izin menghapus template.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('canned_responses').delete().eq('id', id);

  if (error) {
    return { success: false, error: 'Gagal menghapus template: ' + error.message };
  }

  revalidatePath('/canned-responses');
  return { success: true, message: 'Template berhasil dihapus.' };
}
