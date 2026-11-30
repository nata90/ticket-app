'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
  type ChangePasswordInput,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
} from '@/lib/validations/auth';
import type { ActionResult } from '@/types/database';

export async function loginAction(input: LoginInput): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data login tidak valid.',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      success: false,
      error: 'Email atau password salah. Silakan periksa kembali.',
    };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_active')
    .eq('id', data.user.id)
    .single();

  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return {
      success: false,
      error: 'Akun Anda sedang dinonaktifkan. Hubungi Admin IT untuk bantuan.',
    };
  }

  revalidatePath('/', 'layout');
  return { success: true, data: { redirectTo: '/dashboard' } };
}

export async function registerAction(
  input: RegisterInput
): Promise<ActionResult<{ requiresEmailConfirmation?: boolean }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data registrasi tidak valid.',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.full_name,
        department_id: parsed.data.department_id || null,
      },
    },
  });

  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return {
        success: false,
        error: 'Email sudah terdaftar. Silakan masuk menggunakan akun Anda.',
      };
    }
    return {
      success: false,
      error: error.message || 'Gagal mendaftarkan akun. Coba lagi.',
    };
  }

  // Jika Supabase mengaktifkan konfirmasi email, session bisa null
  if (!data.session) {
    return {
      success: true,
      message:
        'Pendaftaran berhasil! Silakan cek kotak masuk email Anda untuk verifikasi sebelum masuk.',
      data: { requiresEmailConfirmation: true },
    };
  }

  revalidatePath('/', 'layout');
  return {
    success: true,
    message: 'Akun berhasil dibuat. Mengarahkan ke dashboard...',
    data: { requiresEmailConfirmation: false },
  };
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function updateProfileAction(input: UpdateProfileInput): Promise<ActionResult> {
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' };
  }

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.full_name,
      department_id: parsed.data.department_id || null,
    })
    .eq('id', user.id);

  if (error) {
    return { success: false, error: 'Gagal memperbarui profil: ' + error.message };
  }

  revalidatePath('/profile');
  revalidatePath('/', 'layout');
  return { success: true, message: 'Profil berhasil diperbarui.' };
}

export async function changePasswordAction(input: ChangePasswordInput): Promise<ActionResult> {
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Password baru tidak valid.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Sesi berakhir. Silakan login kembali.' };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.new_password,
  });

  if (error) {
    return { success: false, error: 'Gagal mengubah password: ' + error.message };
  }

  return { success: true, message: 'Password berhasil diperbarui.' };
}
