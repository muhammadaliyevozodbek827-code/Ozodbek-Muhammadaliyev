import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
} from 'lucide-react';
import type { AuthMode, Profile } from '../types';
import { signInWithGoogle } from '../utils/api';
import { ApexLogo } from './ApexLogo';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthViewProps {
  mode: AuthMode;
  onSwitchMode: (mode: AuthMode) => void;
  onAuthenticated: (profile: Profile) => void;
  onToast: (message: string) => void;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.04c1.64 0 3.12.56 4.28 1.67l3.2-3.2C17.54 1.7 14.95.6 12 .6 7.45.6 3.52 3.21 1.6 7.02l3.73 2.89C6.21 7.21 8.87 5.04 12 5.04z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-2 3.72-4.94 3.72-8.69z"
      />
      <path
        fill="#FBBC05"
        d="M5.33 14.91a7.17 7.17 0 0 1 0-4.82L1.6 7.2a11.4 11.4 0 0 0 0 10.6l3.73-2.89z"
      />
      <path
        fill="#34A853"
        d="M12 23.4c3.24 0 5.95-1.07 7.93-2.9l-3.7-2.87c-1.07.72-2.44 1.15-4.23 1.15-3.13 0-5.79-2.17-6.67-5.07L1.6 16.6C3.52 20.41 7.45 23.4 12 23.4z"
      />
    </svg>
  );
}

export function AuthView({
  mode,
  onSwitchMode,
  onAuthenticated,
  onToast,
}: AuthViewProps) {
  const [loginMsg, setLoginMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [regName, setRegName] = useState('');
  const [regContact, setRegContact] = useState('');
  const [regTerms, setRegTerms] = useState(false);
  const [regMsg, setRegMsg] = useState('');

  async function handleGoogleLogin() {
    setLoginMsg('');
    setSubmitting(true);
    try {
      const profile = await signInWithGoogle();
      onAuthenticated(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google orqali kirishda xatolik.';
      if (msg.includes('popup-closed-by-user')) {
        setLoginMsg('Kirish oynasi yopildi. Qaytadan urinib ko‘ring.');
      } else {
        setLoginMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleRegister(e: FormEvent) {
    e.preventDefault();
    setRegMsg('');
    if (!regTerms) {
      setRegMsg('Foydalanish shartlariga rozilik bildiring.');
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signInWithGoogle({
        full_name: regName.trim() || undefined,
        email_or_phone: regContact.trim() || undefined,
      });
      if (profile.status === 'pending') {
        onToast('Arizangiz qabul qilindi.');
      }
      onAuthenticated(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ro‘yxatdan o‘tishda xatolik.';
      if (msg.includes('popup-closed-by-user')) {
        setRegMsg('Ro‘yxatdan o‘tish oynasi yopildi. Qaytadan urinib ko‘ring.');
      } else {
        setRegMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const isRegister = mode === 'register';

  return (
    <div className="min-h-screen grid grid-cols-1 md:grid-cols-2 bg-[var(--bg)] text-[var(--ink)]">
      {/* Left Hero Panel */}
      <aside
        className="relative overflow-hidden text-white p-7 sm:p-12 flex flex-col justify-between gap-7"
        style={{
          background:
            'linear-gradient(170deg, #7a38e6 0%, var(--brand2) 60%, var(--brand3) 100%)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -right-32 -top-36 w-[420px] h-[420px] rounded-full bg-white/10"
        />
        <span
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute right-36 top-24 w-16 h-16 rounded-[18px] bg-white/15 rotate-12"
        />
        <span
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute left-8 top-64 w-6 h-6 rounded-lg bg-white/20"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-44 w-[200px] h-[200px] rounded-full border-[24px] border-white/10"
        />
        <span
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute -right-10 -bottom-14 w-60 h-60 rounded-[56px] bg-white/10 rotate-12"
        />

        <div className="relative z-10">
          <ApexLogo inverted />
        </div>

        <div className="relative z-10 my-auto py-4">
          <h1 className="text-[34px] sm:text-[46px] lg:text-[50px] font-extrabold leading-[1.08] tracking-[-0.03em] mb-7 max-w-[12ch] text-balance">
            {isRegister
              ? 'Start your climb to a higher score.'
              : 'Your digital SAT, at its peak.'}
          </h1>
          <ul className="grid gap-4 text-[15px] font-semibold">
            <li className="flex items-center gap-3.5">
              <span className="w-[34px] h-[34px] rounded-[9px] bg-white/15 grid place-items-center shrink-0">
                <TrendingUp className="w-[18px] h-[18px]" />
              </span>
              <span>
                {isRegister
                  ? 'Free trial lesson to find your level'
                  : 'Live score and progress trends'}
              </span>
            </li>
            <li className="flex items-center gap-3.5">
              <span className="w-[34px] h-[34px] rounded-[9px] bg-white/15 grid place-items-center shrink-0">
                <Sparkles className="w-[18px] h-[18px]" />
              </span>
              <span>
                {isRegister
                  ? 'Personal score plan from day one'
                  : 'Classroom tests and monthly midterm exams'}
              </span>
            </li>
            <li className="flex items-center gap-3.5">
              <span className="w-[34px] h-[34px] rounded-[9px] bg-white/15 grid place-items-center shrink-0">
                <ShieldCheck className="w-[18px] h-[18px]" />
              </span>
              <span>
                {isRegister ? 'Weekly mock tests in exam format' : 'Real exam environment'}
              </span>
            </li>
          </ul>
        </div>

        <div className="relative z-10 hidden md:block text-[13px] opacity-80">
          © 2026 Apex SAT Center
        </div>
      </aside>

      {/* Right Auth Form Panel */}
      <main className="grid place-items-center px-5 py-9 sm:px-6 sm:py-10">
        <div className="w-full max-w-[450px]">
          <h2 className="text-[34px] sm:text-[38px] font-extrabold tracking-[-0.03em] mb-3">
            {isRegister ? 'Ro‘yxatdan o‘tish' : 'Xush kelibsiz'}
          </h2>
          <p className="text-sm text-[var(--muted)] mb-7">
            {isRegister
              ? 'Google akkauntingiz orqali ariza yuboring — admin tasdiqlaganidan so‘ng kabinetingiz ochiladi.'
              : 'Google akkauntingiz orqali tizimga kiring. Barcha ma’lumotlar doimiy ravishda bulutda saqlanadi.'}
          </p>

          {!isRegister ? (
            <div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 font-bold text-[16px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[14px] py-3.5 px-5 hover:bg-[var(--tint)] hover:border-[var(--brand)] disabled:opacity-60 transition mb-4"
              >
                <GoogleIcon />
                <span>{submitting ? 'Kirilmoqda...' : 'Google bilan kirish'}</span>
                <LogIn className="w-4 h-4 ml-1 text-[var(--brand)]" />
              </button>

              <div className="rounded-[16px] bg-[var(--tint)] border border-[var(--brand)]/25 p-4 text-xs text-[var(--muted)] leading-relaxed">
                <b className="block text-[var(--ink)] mb-1">Qanday ishlaydi?</b>
                <span>
                  Birinchi marta kirganingizda hisobingiz avtomatik yaratiladi. O‘quvchi va
                  o‘qituvchilar admin tasdig‘idan so‘ng o‘z paneliga kiradi.
                </span>
              </div>

              <p className="min-h-[22px] mt-3 text-[14px] text-[var(--err)]" role="status">
                {loginMsg}
              </p>
            </div>
          ) : (
            <form onSubmit={handleGoogleRegister} noValidate>
              <div className="mb-4">
                <label htmlFor="r_n" className="block font-bold text-[14px] mb-1.5">
                  To‘liq ism (ixtiyoriy)
                </label>
                <div className="relative">
                  <User className="w-5 h-5 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="r_n"
                    type="text"
                    autoComplete="name"
                    placeholder="Masalan: Azizbek Karimov"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[14px] py-3.5 pl-11 pr-4 focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/25"
                  />
                </div>
              </div>

              <div className="mb-4">
                <label htmlFor="r_id" className="block font-bold text-[14px] mb-1.5">
                  Telefon raqam (ixtiyoriy)
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="r_id"
                    type="text"
                    placeholder="+998 90 123 45 67"
                    value={regContact}
                    onChange={(e) => setRegContact(e.target.value)}
                    className="w-full bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] rounded-[14px] py-3.5 pl-11 pr-4 focus:outline-none focus:border-[var(--brand)] focus:ring-2 focus:ring-[var(--brand)]/25"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 font-medium text-[var(--muted)] mb-5 cursor-pointer text-sm">
                <input
                  id="r_t"
                  type="checkbox"
                  checked={regTerms}
                  onChange={(e) => setRegTerms(e.target.checked)}
                  className="w-[18px] h-[18px] mt-0.5 accent-[var(--brand)]"
                />
                <span>Foydalanish shartlari va maxfiylik siyosatiga roziman</span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2.5 font-bold text-[16px] text-[var(--on)] bg-[var(--brand)] rounded-[14px] py-3.5 px-5 hover:brightness-95 disabled:opacity-60 transition"
              >
                <GoogleIcon />
                <span>
                  {submitting ? 'Yuborilmoqda...' : 'Google bilan ro‘yxatdan o‘tish'}
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>

              <p className="min-h-[22px] mt-2.5 text-[14px] text-[var(--err)]" role="status">
                {regMsg}
              </p>
            </form>
          )}

          <div className="mt-4">
            <PWAInstallButton />
          </div>

          <p className="text-center mt-5 text-[var(--muted)] text-sm">
            {isRegister ? 'Akkauntingiz bormi? ' : 'Yangi o‘quvchimisiz? '}
            <button
              type="button"
              onClick={() => onSwitchMode(isRegister ? 'login' : 'register')}
              className="text-[var(--brand)] font-bold hover:underline"
            >
              {isRegister ? 'Kirish' : 'Ro‘yxatdan o‘tish'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
