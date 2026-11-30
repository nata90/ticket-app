'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import { createCommentSchema, type CreateCommentInput } from '@/lib/validations/ticket';
import type { ActionResult } from '@/types/database';

export async function addCommentAction(input: CreateCommentInput): Promise<ActionResult> {
  const parsed = createCommentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Komentar tidak valid.',
    };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active) {
    return { success: false, error: 'Sesi berakhir atau akun tidak aktif.' };
  }

  // Pertahanan berlapis: Requester tidak pernah boleh menulis internal note
  const isInternal =
    profile.role === 'technician' || profile.role === 'admin' ? parsed.data.is_internal : false;

  const supabase = await createClient();
  const { error } = await supabase.from('ticket_comments').insert({
    ticket_id: parsed.data.ticket_id,
    author_id: profile.id,
    body: parsed.data.body,
    is_internal: isInternal,
  });

  if (error) {
    return { success: false, error: 'Gagal mengirim komentar: ' + error.message };
  }

  revalidatePath(`/tickets/${parsed.data.ticket_id}`);
  revalidatePath('/tickets');
  return {
    success: true,
    message: isInternal ? 'Catatan internal disimpan.' : 'Komentar berhasil dikirim.',
  };
}
