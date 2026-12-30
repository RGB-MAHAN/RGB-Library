import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] p-6 text-center text-[var(--text)]"
        >
          <div className="max-w-md space-y-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-7 shadow-xl">
            <h1 className="font-editorial text-xl font-bold">مشکلی در نمایش برنامه پیش آمد</h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              لطفاً صفحه را تازه کنید یا دوباره تلاش نمایید.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[var(--accent-amber)] px-6 text-sm font-semibold text-[var(--accent-amber-ink)]"
            >
              تلاش مجدد
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
