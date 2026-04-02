import { Component } from 'react';

/**
 * React class-based ErrorBoundary.
 * Catches render/lifecycle errors in the subtree and shows an ErrorCard.
 * The `onRetry` prop (if provided) is called when the user clicks Retry;
 * otherwise we just reset internal state (which re-mounts children).
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorCard
          label={this.props.label ?? 'Something went wrong'}
          message={this.state.error?.message}
          onRetry={this.handleReset}
        />
      );
    }
    return this.props.children;
  }
}

// ─── Reusable error card (also exported for hook-level errors) ────────────────

export function ErrorCard({ label, message, onRetry, compact = false }) {
  const is429 = message?.toLowerCase().includes('rate limit') ||
                message?.toLowerCase().includes('api call frequency') ||
                message?.toLowerCase().includes('25 requests per day');

  return (
    <div className={`card flex flex-col items-center justify-center gap-3 text-center ${compact ? 'py-6' : 'py-10'}`}>
      <div className="w-10 h-10 rounded-full bg-accent-red/10 border border-accent-red/20 flex items-center justify-center">
        <span className="text-accent-red text-lg font-bold">{is429 ? '⏱' : '!'}</span>
      </div>

      <div className="max-w-xs">
        <p className="text-sm font-medium text-gray-200">{label}</p>
        {is429 ? (
          <>
            <p className="text-xs text-accent-yellow mt-1 font-medium">Rate limit reached</p>
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
              Alpha Vantage free tier allows 25 requests/day and 5/minute.
              Wait a moment then retry, or{' '}
              <a
                href="https://www.alphavantage.co/premium/"
                target="_blank"
                rel="noreferrer"
                className="text-accent-blue hover:underline"
              >
                upgrade your plan
              </a>.
            </p>
          </>
        ) : (
          message && (
            <p className="text-xs text-gray-500 mt-1 leading-relaxed">{message}</p>
          )
        )}
      </div>

      {onRetry && (
        <button
          onClick={onRetry}
          className="px-4 py-1.5 text-xs font-medium bg-bg-secondary border border-gray-600
                     text-gray-200 rounded hover:border-accent-blue hover:text-accent-blue transition-colors"
        >
          ↺ Retry
        </button>
      )}
    </div>
  );
}
