export type Profile = {
  id: string;
  full_name: string | null;
  dni: string | null;
  phone: string | null;
  role: 'user' | 'inspector' | 'admin';
  onboarded: boolean;
};

export type Vehicle = {
  id: string;
  user_id: string;
  plate: string;
  alias: string | null;
};

export type Wallet = { user_id: string; balance_cents: number };

export type WalletTransaction = {
  id: string;
  type: 'topup' | 'parking' | 'refund' | 'adjustment';
  amount_cents: number;
  balance_after_cents: number;
  description: string | null;
  created_at: string;
};

export type ParkingSession = {
  id: string;
  user_id: string;
  vehicle_id: string | null;
  plate: string;
  box_code: string;
  started_at: string;
  auto_end_at: string | null;
  ended_at: string | null;
  status: 'active' | 'finished';
  end_reason: 'manual' | 'auto_timer' | 'no_balance' | 'max_time' | null;
  price_per_hour_cents: number;
  charged_cents: number;
};

export type Infraction = {
  id: string;
  plate: string;
  box_code: string | null;
  observations: string | null;
  had_active_session: boolean;
  status: 'pendiente' | 'enviada' | 'anulada';
  created_at: string;
  inspector_name?: string;
  photo_path?: string | null;
  lat?: number | null;
  lng?: number | null;
};

export type AdminUser = {
  id: string;
  email: string;
  full_name: string | null;
  role: 'user' | 'inspector' | 'admin';
  created_at: string;
};

export type AppConfig = {
  price_per_hour_cents: number;
  min_balance_to_start_cents: number;
  max_session_minutes: number;
  min_topup_cents: number;
  max_topup_cents: number;
  auto_end_minutes: number;
};
