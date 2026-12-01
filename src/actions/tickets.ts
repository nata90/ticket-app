'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getCurrentUserProfile } from '@/lib/supabase/server';
import { DEFAULT_SLA_MINUTES } from '@/lib/sla';
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS, TICKET_TYPE_LABELS } from '@/lib/utils';
import {
  assignTicketSchema,
  createTicketSchema,
  reopenTicketSchema,
  triageTicketSchema,
  updateTicketStatusSchema,
  type AssignTicketInput,
  type CreateTicketInput,
  type TriageTicketInput,
  type UpdateTicketStatusInput,
} from '@/lib/validations/ticket';
import type { ActionResult, TicketStatus } from '@/types/database';

export async function createTicketAction(
  input: CreateTicketInput
): Promise<ActionResult<{ id: string; ticket_number: string }>> {
  const parsed = createTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Formulir tiket tidak valid.',
    };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active) {
    return { success: false, error: 'Sesi tidak valid atau akun tidak aktif.' };
  }

  const supabase = await createClient();
  const data = parsed.data;

  // Ambil SLA Policy berdasarkan prioritas
  const { data: policy } = await supabase
    .from('sla_policies')
    .select('first_response_minutes, resolution_minutes')
    .eq('priority', data.priority)
    .single();

  const fallback = DEFAULT_SLA_MINUTES[data.priority];
  const now = new Date();
  const responseDue = new Date(
    now.getTime() + (policy?.first_response_minutes ?? fallback.firstResponse) * 60_000
  );
  const resolutionDue = new Date(
    now.getTime() + (policy?.resolution_minutes ?? fallback.resolution) * 60_000
  );

  const insertPayload = {
    ticket_number: '', // Diisi otomatis oleh trigger DB TKT-YYYYMMDD-XXXX
    title: data.title,
    description: data.description,
    ticket_type: data.ticket_type,
    subcategory_id: data.subcategory_id,
    priority: data.priority,
    status: 'open' as TicketStatus,
    requester_id: profile.id,
    application_id: data.ticket_type === 'application' ? data.application_id || null : null,
    app_module: data.ticket_type === 'application' ? data.app_module || null : null,
    app_environment: data.ticket_type === 'application' ? data.app_environment || null : null,
    error_message: data.ticket_type === 'application' ? data.error_message || null : null,
    hardware_type_id: data.ticket_type === 'hardware' ? data.hardware_type_id || null : null,
    location_id: data.ticket_type === 'hardware' ? data.location_id || null : null,
    asset_code: data.ticket_type === 'hardware' ? data.asset_code || null : null,
    sla_response_due_at: responseDue.toISOString(),
    sla_resolution_due_at: resolutionDue.toISOString(),
  };

  const { data: created, error } = await supabase
    .from('tickets')
    .insert(insertPayload)
    .select('id, ticket_number')
    .single();

  if (error || !created) {
    return {
      success: false,
      error: 'Gagal membuat tiket: ' + (error?.message ?? 'Kesalahan tak dikenal.'),
    };
  }

  revalidatePath('/tickets');
  revalidatePath('/dashboard');
  return {
    success: true,
    message: `Tiket ${created.ticket_number} berhasil dibuat.`,
    data: { id: created.id, ticket_number: created.ticket_number },
  };
}

export async function claimTicketAction(ticketId: string): Promise<ActionResult> {
  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || (profile.role !== 'technician' && profile.role !== 'admin')) {
    return { success: false, error: 'Anda tidak memiliki izin mengambil tiket.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('claim_ticket', { p_ticket_id: ticketId });

  if (error) {
    return {
      success: false,
      error: error.message || 'Tiket sudah diambil teknisi lain atau tidak tersedia.',
    };
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath('/dashboard');
  return { success: true, message: 'Tiket berhasil diambil dan berstatus In Progress.' };
}

export async function assignTicketAction(input: AssignTicketInput): Promise<ActionResult> {
  const parsed = assignTicketSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Parameter assignment tidak valid.' };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || (profile.role !== 'technician' && profile.role !== 'admin')) {
    return { success: false, error: 'Anda tidak memiliki izin menetapkan teknisi.' };
  }

  const supabase = await createClient();
  const { data: ticket, error: fetchErr } = await supabase
    .from('tickets')
    .select('id, ticket_number, title, status, requester_id, assignee_id')
    .eq('id', parsed.data.ticket_id)
    .single();

  if (fetchErr || !ticket) {
    return { success: false, error: 'Tiket tidak ditemukan.' };
  }

  if (ticket.status === 'closed') {
    return { success: false, error: 'Tiket yang sudah ditutup tidak dapat di-assign ulang.' };
  }

  let newAssigneeName = 'Belum Ditugaskan';
  if (parsed.data.assignee_id) {
    const { data: assignee } = await supabase
      .from('profiles')
      .select('id, full_name, role, is_active')
      .eq('id', parsed.data.assignee_id)
      .single();

    if (!assignee || !assignee.is_active || (assignee.role !== 'technician' && assignee.role !== 'admin')) {
      return { success: false, error: 'Teknisi tujuan tidak valid atau tidak aktif.' };
    }
    newAssigneeName = assignee.full_name;
  }

  let oldAssigneeName = 'Belum Ditugaskan';
  if (ticket.assignee_id) {
    const { data: oldAssignee } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', ticket.assignee_id)
      .single();
    if (oldAssignee) oldAssigneeName = oldAssignee.full_name;
  }

  const nextStatus: TicketStatus =
    parsed.data.assignee_id && ticket.status === 'open' ? 'in_progress' : ticket.status;

  const { data: updatedTicket, error: updateErr } = await supabase
    .from('tickets')
    .update({
      assignee_id: parsed.data.assignee_id,
      status: nextStatus,
    })
    .eq('id', ticket.id)
    .select('id, assignee_id')
    .maybeSingle();

  if (updateErr) {
    return { success: false, error: 'Gagal memperbarui assignment: ' + updateErr.message };
  }

  if (!updatedTicket) {
    return {
      success: false,
      error:
        'Gagal memperbarui assignment tiket. Pastikan Anda memiliki izin untuk mengubah penugasan tiket ini.',
    };
  }

  await supabase.from('ticket_activities').insert({
    ticket_id: ticket.id,
    actor_id: profile.id,
    action: 'assigned',
    old_value: oldAssigneeName,
    new_value: newAssigneeName,
    metadata: { assignee_id: parsed.data.assignee_id },
  });

  if (nextStatus !== ticket.status) {
    await supabase.from('ticket_activities').insert({
      ticket_id: ticket.id,
      actor_id: profile.id,
      action: 'status_changed',
      old_value: ticket.status,
      new_value: nextStatus,
    });
  }

  if (parsed.data.assignee_id && parsed.data.assignee_id !== profile.id) {
    await supabase.rpc('create_notification', {
      p_user_id: parsed.data.assignee_id,
      p_ticket_id: ticket.id,
      p_type: 'assigned',
      p_title: `Penugasan Tiket ${ticket.ticket_number}`,
      p_message: `${profile.full_name} menugaskan tiket "${ticket.title}" kepada Anda.`,
    });
  }

  if (ticket.requester_id !== profile.id) {
    await supabase.rpc('create_notification', {
      p_user_id: ticket.requester_id,
      p_ticket_id: ticket.id,
      p_type: 'assigned',
      p_title: `Update Penanganan ${ticket.ticket_number}`,
      p_message: parsed.data.assignee_id
        ? `Tiket Anda kini ditangani oleh ${newAssigneeName}.`
        : `Tiket Anda dikembalikan ke antrean tim IT.`,
    });
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${ticket.id}`);
  revalidatePath('/dashboard');
  return { success: true, message: `Assignment diperbarui ke ${newAssigneeName}.` };
}

export async function updateTicketStatusAction(
  input: UpdateTicketStatusInput
): Promise<ActionResult> {
  const parsed = updateTicketStatusSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Perubahan status tidak valid.',
    };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active) {
    return { success: false, error: 'Sesi tidak valid.' };
  }

  const supabase = await createClient();
  const { data: ticket, error: fetchErr } = await supabase
    .from('tickets')
    .select('*')
    .eq('id', parsed.data.ticket_id)
    .single();

  if (fetchErr || !ticket) {
    return { success: false, error: 'Tiket tidak ditemukan.' };
  }

  const targetStatus = parsed.data.status;

  if (targetStatus === 'closed') {
    const { error } = await supabase.rpc('requester_confirm_close', { p_ticket_id: ticket.id });
    if (error) return { success: false, error: error.message };
    revalidatePath(`/tickets/${ticket.id}`);
    revalidatePath('/tickets');
    revalidatePath('/dashboard');
    return { success: true, message: 'Tiket berhasil ditutup.' };
  }

  if (profile.role !== 'admin' && profile.role !== 'technician') {
    return { success: false, error: 'Hanya Teknisi atau Admin yang dapat mengubah status ini.' };
  }

  if (
    profile.role === 'technician' &&
    ticket.assignee_id &&
    ticket.assignee_id !== profile.id
  ) {
    return {
      success: false,
      error: 'Anda hanya dapat mengubah status tiket yang sedang Anda tangani.',
    };
  }

  if (ticket.status === 'closed') {
    return { success: false, error: 'Tiket berstatus Closed tidak dapat diubah lagi.' };
  }

  const now = new Date();
  const updates: Record<string, unknown> = {
    status: targetStatus,
  };

  if (!ticket.assignee_id) {
    updates.assignee_id = profile.id;
  }

  // Hitung SLA Pause / Resume
  let addedPauseSeconds = 0;
  let adjustedResolutionDue = new Date(ticket.sla_resolution_due_at);

  if (ticket.status === 'pending_user' && targetStatus !== 'pending_user') {
    if (ticket.sla_paused_at) {
      addedPauseSeconds = Math.max(
        0,
        Math.floor((now.getTime() - new Date(ticket.sla_paused_at).getTime()) / 1000)
      );
      adjustedResolutionDue = new Date(adjustedResolutionDue.getTime() + addedPauseSeconds * 1000);
      updates.sla_paused_seconds = (ticket.sla_paused_seconds ?? 0) + addedPauseSeconds;
      updates.sla_resolution_due_at = adjustedResolutionDue.toISOString();
    }
    updates.sla_paused_at = null;
  } else if (ticket.status !== 'pending_user' && targetStatus === 'pending_user') {
    updates.sla_paused_at = now.toISOString();
  }

  if (targetStatus === 'resolved') {
    updates.resolution_summary = parsed.data.resolution_summary;
    updates.resolved_at = now.toISOString();
    updates.sla_resolution_breached = now.getTime() > adjustedResolutionDue.getTime();
  }

  const { data: updatedTicket, error: updateErr } = await supabase
    .from('tickets')
    .update(updates)
    .eq('id', ticket.id)
    .select('id')
    .maybeSingle();

  if (updateErr) {
    return { success: false, error: 'Gagal mengubah status tiket: ' + updateErr.message };
  }

  if (!updatedTicket) {
    return {
      success: false,
      error: 'Gagal mengubah status tiket. Anda tidak memiliki izin memperbarui tiket ini.',
    };
  }

  await supabase.from('ticket_activities').insert({
    ticket_id: ticket.id,
    actor_id: profile.id,
    action: 'status_changed',
    old_value: ticket.status,
    new_value: targetStatus,
    metadata: {
      ...(parsed.data.resolution_summary
        ? { resolution_summary: parsed.data.resolution_summary }
        : {}),
      ...(addedPauseSeconds > 0 ? { resumed_seconds: addedPauseSeconds } : {}),
    },
  });

  if (ticket.status !== 'pending_user' && targetStatus === 'pending_user') {
    await supabase.from('ticket_activities').insert({
      ticket_id: ticket.id,
      actor_id: profile.id,
      action: 'sla_paused',
      old_value: 'running',
      new_value: 'paused',
    });
  } else if (ticket.status === 'pending_user' && targetStatus !== 'pending_user') {
    await supabase.from('ticket_activities').insert({
      ticket_id: ticket.id,
      actor_id: profile.id,
      action: 'sla_resumed',
      old_value: 'paused',
      new_value: 'running',
      metadata: { paused_seconds_added: addedPauseSeconds },
    });
  }

  // Notifikasi ke Requester
  if (ticket.requester_id !== profile.id) {
    const statusLabel = TICKET_STATUS_LABELS[targetStatus];
    const extraMsg =
      targetStatus === 'pending_user'
        ? ' Tim IT membutuhkan informasi atau konfirmasi dari Anda.'
        : targetStatus === 'resolved'
          ? ' Mohon periksa hasil penanganan lalu konfirmasi selesai atau buka kembali jika masalah masih terjadi.'
          : '';

    await supabase.rpc('create_notification', {
      p_user_id: ticket.requester_id,
      p_ticket_id: ticket.id,
      p_type: 'status_changed',
      p_title: `Status ${ticket.ticket_number}: ${statusLabel}`,
      p_message: `Tiket "${ticket.title}" diperbarui menjadi ${statusLabel}.${extraMsg}`,
    });
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${ticket.id}`);
  revalidatePath('/dashboard');
  return {
    success: true,
    message: `Status tiket diperbarui menjadi ${TICKET_STATUS_LABELS[targetStatus]}.`,
  };
}

export async function triageTicketAction(input: TriageTicketInput): Promise<ActionResult> {
  const parsed = triageTicketSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: 'Input triage tidak valid.' };
  }

  const profile = await getCurrentUserProfile();
  if (!profile || !profile.is_active || (profile.role !== 'technician' && profile.role !== 'admin')) {
    return { success: false, error: 'Anda tidak memiliki izin melakukan triage tiket.' };
  }

  const supabase = await createClient();
  const { data: ticket, error: fetchErr } = await supabase
    .from('tickets')
    .select('*')
    .eq('id', parsed.data.ticket_id)
    .single();

  if (fetchErr || !ticket) {
    return { success: false, error: 'Tiket tidak ditemukan.' };
  }

  if (ticket.status === 'closed') {
    return { success: false, error: 'Tiket yang sudah ditutup tidak dapat diubah.' };
  }

  const updates: Record<string, unknown> = {
    priority: parsed.data.priority,
    ticket_type: parsed.data.ticket_type,
    subcategory_id: parsed.data.subcategory_id,
  };

  const priorityChanged = ticket.priority !== parsed.data.priority;
  const typeChanged = ticket.ticket_type !== parsed.data.ticket_type;

  if (priorityChanged) {
    const { data: policy } = await supabase
      .from('sla_policies')
      .select('first_response_minutes, resolution_minutes')
      .eq('priority', parsed.data.priority)
      .single();

    const fallback = DEFAULT_SLA_MINUTES[parsed.data.priority];
    const createdMs = new Date(ticket.created_at).getTime();
    const pausedMs = (ticket.sla_paused_seconds ?? 0) * 1000;

    updates.sla_response_due_at = new Date(
      createdMs + (policy?.first_response_minutes ?? fallback.firstResponse) * 60_000
    ).toISOString();
    updates.sla_resolution_due_at = new Date(
      createdMs + (policy?.resolution_minutes ?? fallback.resolution) * 60_000 + pausedMs
    ).toISOString();
  }

  if (typeChanged && parsed.data.clear_assignee_on_transfer) {
    updates.assignee_id = null;
    if (ticket.status === 'in_progress') {
      updates.status = 'open';
    }
  }

  const { data: updatedTicket, error: updateErr } = await supabase
    .from('tickets')
    .update(updates)
    .eq('id', ticket.id)
    .select('id')
    .maybeSingle();

  if (updateErr) {
    return { success: false, error: 'Gagal menyimpan perubahan triage: ' + updateErr.message };
  }

  if (!updatedTicket) {
    return {
      success: false,
      error: 'Gagal menyimpan perubahan triage. Anda tidak memiliki izin memperbarui tiket ini.',
    };
  }

  if (priorityChanged) {
    await supabase.from('ticket_activities').insert({
      ticket_id: ticket.id,
      actor_id: profile.id,
      action: 'priority_changed',
      old_value: TICKET_PRIORITY_LABELS[ticket.priority as keyof typeof TICKET_PRIORITY_LABELS],
      new_value: TICKET_PRIORITY_LABELS[parsed.data.priority],
    });
  }

  if (typeChanged) {
    await supabase.from('ticket_activities').insert({
      ticket_id: ticket.id,
      actor_id: profile.id,
      action: 'transferred',
      old_value: TICKET_TYPE_LABELS[ticket.ticket_type as keyof typeof TICKET_TYPE_LABELS],
      new_value: TICKET_TYPE_LABELS[parsed.data.ticket_type],
      metadata: { clear_assignee: Boolean(parsed.data.clear_assignee_on_transfer) },
    });

    if (ticket.requester_id !== profile.id) {
      await supabase.rpc('create_notification', {
        p_user_id: ticket.requester_id,
        p_ticket_id: ticket.id,
        p_type: 'assigned',
        p_title: `Transfer Tim untuk ${ticket.ticket_number}`,
        p_message: `Tiket Anda dipindahkan ke kategori ${TICKET_TYPE_LABELS[parsed.data.ticket_type]} agar ditangani tim spesialis yang sesuai.`,
      });
    }
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${ticket.id}`);
  revalidatePath('/dashboard');
  return { success: true, message: 'Perubahan triage tiket berhasil disimpan.' };
}

export async function confirmCloseTicketAction(ticketId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('requester_confirm_close', { p_ticket_id: ticketId });
  if (error) {
    return { success: false, error: error.message || 'Gagal mengonfirmasi penutupan tiket.' };
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${ticketId}`);
  revalidatePath('/dashboard');
  return { success: true, message: 'Terima kasih! Tiket telah dikonfirmasi selesai dan ditutup.' };
}

export async function reopenTicketAction(input: {
  ticket_id: string;
  reason: string;
}): Promise<ActionResult> {
  const parsed = reopenTicketSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Alasan membuka kembali tiket tidak valid.',
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc('requester_reopen_ticket', {
    p_ticket_id: parsed.data.ticket_id,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return { success: false, error: error.message || 'Gagal membuka kembali tiket.' };
  }

  revalidatePath('/tickets');
  revalidatePath(`/tickets/${parsed.data.ticket_id}`);
  revalidatePath('/dashboard');
  return { success: true, message: 'Tiket berhasil dibuka kembali ke status In Progress.' };
}
