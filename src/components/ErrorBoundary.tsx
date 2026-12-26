import { Component, ErrorInfo, ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2] px-6 py-16 text-center">
          <div className="max-w-md space-y-4">
            <p className="font-bengali text-[#8F1D21] text-lg">রাঙা আলতা</p>
            <h1 className="font-display text-3xl font-semibold text-[#1F1916]">
              Something went quiet
            </h1>
            <p className="text-sm text-[#66594F] leading-relaxed">
              We ran into an unexpected issue while loading this view. Please refresh to continue
              browsing Ranga Alta.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 inline-flex items-center justify-center px-6 py-2.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
