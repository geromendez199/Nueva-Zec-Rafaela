import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from './supabase';
import { useAuth } from './auth';
import type { AppConfig, ParkingSession, Profile, Vehicle, Wallet, WalletTransaction } from './types';

const keys = {
  profile: (uid?: string) => ['profile', uid] as const,
  wallet: (uid?: string) => ['wallet', uid] as const,
  vehicles: (uid?: string) => ['vehicles', uid] as const,
  active: (uid?: string) => ['active-session', uid] as const,
  txs: (uid?: string) => ['transactions', uid] as const,
  sessions: (uid?: string) => ['sessions', uid] as const,
  config: ['config'] as const,
};

function useUid() {
  return useAuth().session?.user.id;
}

export function useProfile() {
  const uid = useUid();
  return useQuery({
    queryKey: keys.profile(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', uid!).single();
      if (error) throw error;
      return data as Profile;
    },
  });
}

export function useConfig() {
  return useQuery({
    queryKey: keys.config,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('app_config').select('*').eq('id', 1).single();
      if (error) throw error;
      return data as AppConfig;
    },
  });
}

export function useWallet() {
  const uid = useUid();
  return useQuery({
    queryKey: keys.wallet(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('wallets').select('*').eq('user_id', uid!).single();
      if (error) throw error;
      return data as Wallet;
    },
  });
}

export function useVehicles() {
  const uid = useUid();
  return useQuery({
    queryKey: keys.vehicles(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from('vehicles').select('*').eq('user_id', uid!).order('created_at');
      if (error) throw error;
      return data as Vehicle[];
    },
  });
}

export function useActiveSession() {
  const uid = useUid();
  return useQuery({
    queryKey: keys.active(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('parking_sessions')
        .select('*')
        .eq('user_id', uid!)
        .eq('status', 'active')
        .maybeSingle();
      if (error) throw error;
      return (data as ParkingSession | null) ?? null;
    },
  });
}

export function useTransactions() {
  const uid = useUid();
  return useQuery({
    queryKey: keys.txs(uid),
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('wallet_transactions')
        .select('*')
        .eq('user_id', uid!)
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as WalletTransaction[];
    },
  });
}

/** Mantiene saldo y estacionamiento al día cuando el servidor cambia algo (auto-corte, pago de MP). */
export function useRealtimeSync() {
  const uid = useUid();
  const qc = useQueryClient();
  useEffect(() => {
    if (!uid) return;
    const refresh = () => {
      qc.invalidateQueries({ queryKey: keys.wallet(uid) });
      qc.invalidateQueries({ queryKey: keys.active(uid) });
      qc.invalidateQueries({ queryKey: keys.txs(uid) });
    };
    const channel = supabase
      .channel(`sync-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets', filter: `user_id=eq.${uid}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'parking_sessions', filter: `user_id=eq.${uid}` }, refresh)
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [uid, qc]);
}

export function useRefreshAll() {
  const uid = useUid();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: keys.wallet(uid) }),
      qc.invalidateQueries({ queryKey: keys.active(uid) }),
      qc.invalidateQueries({ queryKey: keys.txs(uid) }),
    ]);
}

// ───────────── Mutaciones ─────────────

export function useUpdateProfile() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, 'full_name' | 'dni' | 'phone' | 'onboarded'>>) => {
      const { error } = await supabase.from('profiles').update(patch).eq('id', uid!);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.profile(uid) }),
  });
}

export function useAddVehicle() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { plate: string; alias?: string }) => {
      const { error } = await supabase.from('vehicles').insert({ user_id: uid!, plate: v.plate, alias: v.alias || null });
      if (error) {
        if (error.code === '23505') throw new Error('Ya cargaste esa patente');
        throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.vehicles(uid) }),
  });
}

export function useDeleteVehicle() {
  const uid = useUid();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('vehicles').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.vehicles(uid) }),
  });
}

export function useStartParking() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (args: { vehicleId: string; boxCode: string; autoEnd: boolean }) => {
      const { data, error } = await supabase.rpc('start_parking', {
        p_vehicle_id: args.vehicleId,
        p_box_code: args.boxCode,
        p_auto_end: args.autoEnd,
      });
      if (error) throw new Error(error.message);
      return data as ParkingSession;
    },
    onSuccess: () => refresh(),
  });
}

export function useStopParking() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data, error } = await supabase.rpc('stop_parking', { p_session_id: sessionId });
      if (error) throw new Error(error.message);
      return data as ParkingSession;
    },
    onSuccess: () => refresh(),
  });
}

export function useSetAutoEnd() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: async (args: { sessionId: string; enabled: boolean }) => {
      const { error } = await supabase.rpc('set_auto_end', { p_session_id: args.sessionId, p_enabled: args.enabled });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => refresh(),
  });
}

// ───────────── Inspector / Admin ─────────────

export function useReportInfraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { plate: string; boxCode?: string; observations?: string; lat?: number; lng?: number; photoPath?: string }) => {
      const { error } = await supabase.rpc('report_infraction', {
        p_plate: args.plate,
        p_box_code: args.boxCode ?? null,
        p_observations: args.observations ?? null,
        p_lat: args.lat ?? null,
        p_lng: args.lng ?? null,
        p_photo_path: args.photoPath ?? null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-infractions'] }),
  });
}

export type MyInfraction = { id: string; plate: string; box_code: string | null; observations: string | null; status: 'pendiente' | 'enviada' | 'anulada'; created_at: string; photo_path: string | null; lat: number | null; lng: number | null };

export function useMyInfractions() {
  const uid = useUid();
  return useQuery({
    queryKey: ['my-infractions', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('infractions')
        .select('id,plate,box_code,observations,status,created_at,photo_path,lat,lng')
        .eq('inspector_id', uid!)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      return data as MyInfraction[];
    },
  });
}

export function useCancelInfraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('inspector_cancel_infraction', { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-infractions'] }),
  });
}

export function useAdminUsers() {
  const uid = useUid();
  return useQuery({
    queryKey: ['admin-users', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_users');
      if (error) throw new Error(error.message);
      return (data ?? []) as import('./types').AdminUser[];
    },
  });
}

export function useSetRole() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async (args: { email: string; role: 'user' | 'inspector' | 'admin' }) => {
      const { error } = await supabase.rpc('admin_set_role', { p_email: args.email, p_role: args.role });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-users', uid] }),
  });
}

export function useAdminInfractions(status?: string) {
  const uid = useUid();
  return useQuery({
    queryKey: ['admin-infractions', uid, status ?? 'all'],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_infractions', { p_status: status ?? null });
      if (error) throw new Error(error.message);
      return (data ?? []) as import('./types').Infraction[];
    },
  });
}

export function useAdminVerifiers() {
  const uid = useUid();
  return useQuery({
    queryKey: ['admin-verifiers', uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_list_verifiers');
      if (error) throw new Error(error.message);
      return (data ?? []) as { id: string; full_name: string | null; access_code: string | null; created_at: string; disabled_at: string | null }[];
    },
  });
}

export function useUpdateVerifier() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async ({ userId, fullName }: { userId: string; fullName: string }) => {
      const { error } = await supabase.rpc('admin_update_verifier', { p_user_id: userId, p_full_name: fullName });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-verifiers', uid] }),
  });
}

export function useSetVerifierActive() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async ({ userId, active }: { userId: string; active: boolean }) => {
      const { error } = await supabase.rpc('admin_set_verifier_active', { p_user_id: userId, p_active: active });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-verifiers', uid] }),
  });
}

export function useDeleteVerifier() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc('admin_delete_verifier', { p_user_id: userId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-verifiers', uid] }),
  });
}

export function useCreateVerifier() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async (fullName: string) => {
      const { data, error } = await supabase.rpc('admin_create_verifier', { p_full_name: fullName });
      if (error) throw new Error(error.message);
      return data as string; // el código generado
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-verifiers', uid] }),
  });
}

export function useRegenCode() {
  const qc = useQueryClient();
  const uid = useUid();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.rpc('admin_regen_code', { p_user_id: userId });
      if (error) throw new Error(error.message);
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-verifiers', uid] }),
  });
}

export function useUpdateInfractionStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; status: 'pendiente' | 'enviada' | 'anulada' }) => {
      const { error } = await supabase.from('infractions').update({ status: args.status }).eq('id', args.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-infractions'] }),
  });
}

export async function createTopup(amountCents: number): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-topup', { body: { amount_cents: amountCents } });
  if (error) throw new Error('No se pudo iniciar el pago. Probá de nuevo.');
  if (!data?.init_point) throw new Error(data?.error ?? 'No se pudo iniciar el pago');
  return data.init_point as string;
}
