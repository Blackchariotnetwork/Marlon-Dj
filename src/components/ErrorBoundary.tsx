import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0D10] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#14171D] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-semibold text-white font-display">
              Console Recovery Required
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              DeckCraft encountered a data or audio state error. Reloading restores your workstation cleanly.
            </p>
            <div className="p-3 rounded-lg bg-[#0B0D10] border border-slate-800 font-mono text-xs text-rose-300 break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-lg transition-colors"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
