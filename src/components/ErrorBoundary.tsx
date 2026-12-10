import { Component, ErrorInfo, ReactNode } from 'react';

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
    let friendly = error.message || 'Something went wrong.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        friendly = `Firebase ${parsed.operationType ?? 'sync'} error: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('DarshanDhana ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen darshan-canvas-bg flex items-center justify-center p-6 text-[#4C0519]">
          <div className="max-w-md w-full rounded-3xl bg-[#FFF5F7] border border-[#FECDD3] p-6 shadow-xl text-center space-y-4">
            <h1 className="font-display text-xl font-extrabold text-[#4C0519]">
              DarshanDhana — Temporary Issue
            </h1>
            <p className="text-xs sm:text-sm text-[#881337] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white text-sm font-extrabold cursor-pointer"
            >
              Reload DarshanDhana
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
