import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected interface error occurred.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error && parsed.operationType) {
        readable = `Cloud sync permission notice (${parsed.operationType} on ${parsed.path || 'record'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#071A13] text-[#ECFDF5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-emerald-500/25 bg-[#0B241B] p-8 space-y-4">
            <p className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              KRISHI SENSE AI · Recovery View
            </p>
            <h1 className="font-display text-2xl font-bold text-white">
              Something interrupted this view
            </h1>
            <p className="text-sm text-emerald-100/80 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-emerald-500 text-[#071A13] text-sm font-semibold hover:bg-emerald-400 transition-colors"
            >
              Return to Command Center
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
