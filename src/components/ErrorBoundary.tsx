import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Kutilmagan xatolik yuz berdi.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Apex SAT ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error) displayMsg = parsed.error;
      } catch {
        // Keep original message
      }

      return (
        <div className="min-h-screen grid place-items-center bg-[var(--bg)] text-[var(--ink)] p-6">
          <div className="max-w-md w-full bg-[var(--surface)] border border-[var(--line)] rounded-[22px] p-6 text-center">
            <h1 className="text-[22px] font-extrabold m-0 mb-2">Xatolik yuz berdi</h1>
            <p className="text-sm text-[var(--muted)] mb-5 break-words">{displayMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-[12px] bg-[var(--brand)] text-[var(--on)] font-bold text-sm hover:brightness-95 transition"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
