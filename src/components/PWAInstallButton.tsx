import { useEffect, useState } from 'react';
import { Download, MonitorSmartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function install(): Promise<boolean> {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 px-3 py-2 rounded-[12px] border border-[var(--line)] bg-[var(--bg)] hover:bg-[var(--tint)] hover:border-[var(--brand)] text-xs font-bold text-[var(--ink)] transition whitespace-nowrap shrink-0'
            : 'w-full flex items-center justify-center gap-2.5 font-bold text-sm bg-[var(--surface)] text-[var(--brand)] border border-[var(--brand)]/40 rounded-[14px] py-3 px-4 hover:bg-[var(--tint)] transition whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'O‘rnatish' : 'Ilovani kompyuterga / telefonga o‘rnatish'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-[22px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] p-6 shadow-xl grid gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-[11px] bg-[var(--tint)] text-[var(--brand)] grid place-items-center">
                  <MonitorSmartphone className="w-5 h-5" />
                </span>
                <h3 className="text-[18px] font-extrabold m-0">Apex SAT ilovasini o‘rnatish</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-[10px] hover:bg-[var(--tint)]"
                aria-label="Yopish"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="text-sm text-[var(--muted)] grid gap-2 leading-relaxed">
                <p className="m-0">iPhone yoki iPad’da o‘rnatish uchun:</p>
                <ol className="m-0 pl-5 grid gap-1.5 text-[var(--ink)] font-medium">
                  <li>
                    Safari pastki panelidagi <b>Share (Ulashish)</b> tugmasini bosing.
                  </li>
                  <li>
                    Pastga tushib <b>Add to Home Screen (Ekran boshiga qo‘shish)</b> ni tanlang.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="text-sm text-[var(--muted)] grid gap-2 leading-relaxed">
                <p className="m-0">
                  Windows kompyuter yoki Android telefonga alohida dastur sifatida o‘rnatish uchun:
                </p>
                <ol className="m-0 pl-5 grid gap-1.5 text-[var(--ink)] font-medium">
                  <li>
                    Saytni Chrome yoki Edge’da alohida oynada oching (AI Studio ramkasidan tashqarida).
                  </li>
                  <li>
                    Manzil qatori o‘ng tomonidagi <b>O‘rnatish (Install)</b> belgisini bosing —
                    yoki Chrome menyusidan (⋮) <b>Cast, save, and share → Install Apex SAT</b> ni
                    tanlang.
                  </li>
                  <li>
                    Shundan so‘ng ish stolingizda (Desktop) alohida <b>Apex SAT</b> dasturi paydo
                    bo‘ladi.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </>
  );
}
