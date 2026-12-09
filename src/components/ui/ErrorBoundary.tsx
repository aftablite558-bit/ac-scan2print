import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';
import {errorMonitor} from '../../lib/monitoring';
import {GlassSurface} from './GlassSurface';
import {GlassButton} from './GlassButton';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  boundaryName?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
  };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const route =
      typeof window !== 'undefined' ? window.location.pathname : undefined;
    errorMonitor.captureError(error, {
      route,
      code: 'REACT_BOUNDARY_FAULT',
      metadata: {
        boundary: this.props.boundaryName ?? 'app-root',
        componentDepth: info.componentStack
          ? info.componentStack.split('\n').length
          : 0,
      },
    });
  }

  private handleReset = (): void => {
    this.setState({hasError: false});
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <div
        role="alert"
        className="mx-auto flex min-h-[280px] max-w-xl items-center justify-center p-6"
      >
        <GlassSurface variant="frosted" className="w-full p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#ffbe55]/45 bg-[#ffbe55]/15 text-[#ffd996]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-xl font-bold text-[#f7fcff]">
            Something interrupted this view
          </h2>
          <p className="mt-2 text-sm text-[#b9d0e2]">
            Please retry rendering this section or return to the main screen.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <GlassButton variant="primary" onClick={this.handleReset}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try Again
            </GlassButton>
            <GlassButton variant="secondary" to="/">
              Return Home
            </GlassButton>
          </div>
        </GlassSurface>
      </div>
    );
  }
}
