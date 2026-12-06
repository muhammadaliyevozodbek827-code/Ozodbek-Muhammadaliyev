import { Clock, LogOut, RefreshCw } from 'lucide-react';
import type { Profile } from '../types';
import { ApexLogo } from './ApexLogo';

interface PendingApprovalViewProps {
  profile: Profile;
  onRefresh: () => void;
  onSignOut: () => void;
  refreshing: boolean;
}

export function PendingApprovalView({
  profile,
  onRefresh,
  onSignOut,
  refreshing,
}: PendingApprovalViewProps) {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)] flex flex-col items-center justify-center p-5">
      <div className="w-full max-w-[480px] bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-7 sm:p-8 text-center">
        <div className="flex justify-center mb-6">
          <ApexLogo />
        </div>

        <div className="w-16 h-16 rounded-[18px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center mx-auto mb-5">
          <Clock className="w-8 h-8" />
        </div>

        <h1 className="text-[24px] sm:text-[28px] font-extrabold tracking-[-0.02em] m-0 mb-3 text-balance">
          Arizangiz qabul qilindi, admin tasdiqlashini kuting
        </h1>

        <p className="text-sm text-[var(--muted)] m-0 mb-6">
          Salom, <b>{profile.full_name}</b> ({profile.email_or_phone}). Administrator rolingiz va
          guruhingizni tasdiqlagandan so‘ng tizimdan foydalanishingiz mumkin.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="flex-1 flex items-center justify-center gap-2 rounded-[14px] py-3 px-4 bg-[var(--brand)] text-[var(--on)] font-bold text-sm hover:brightness-95 disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Holatni tekshirish</span>
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center justify-center gap-2 rounded-[14px] py-3 px-4 border border-[var(--line)] bg-[var(--surface)] font-bold text-sm hover:bg-[var(--tint)] transition"
          >
            <LogOut className="w-4 h-4" />
            <span>Chiqish</span>
          </button>
        </div>
      </div>
    </div>
  );
}
