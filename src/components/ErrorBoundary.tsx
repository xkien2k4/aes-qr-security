import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra sự cố không mong muốn trong trình duyệt.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof console !== 'undefined' && console.error) {
      console.error('AES QR SECURITY boundary caught error:', error, info);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#060B18] p-6 text-slate-100">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0B1224] p-6">
            <h1 className="text-lg font-bold text-white">Đã phát hiện lỗi giao diện</h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Hệ thống đã chặn sự cố để đảm bảo an toàn dữ liệu trên trình duyệt của bạn.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg bg-[#060B18] p-3 font-mono text-xs text-rose-300">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Khôi phục ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
