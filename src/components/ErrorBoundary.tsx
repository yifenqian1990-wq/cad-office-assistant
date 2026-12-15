import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught component error:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  private handleFullReset = () => {
    try {
      localStorage.removeItem('autocad_ai_settings');
    } catch {}
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 m-4 bg-white dark:bg-stone-900 border border-red-200 dark:border-red-900/50 rounded-2xl shadow-lg flex flex-col items-center justify-center text-center max-w-xl mx-auto my-12 animate-in fade-in duration-200">
          <div className="w-12 h-12 bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-full flex items-center justify-center mb-4 shadow-sm">
            <AlertCircle size={24} />
          </div>
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mb-1">
            {this.props.fallbackTitle || '组件加载时遇到异常'}
          </h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 max-w-md">
            界面渲染时发生未捕获错误，已为您自动防护拦截，防止整页白屏。
          </p>
          {this.state.error && (
            <div className="w-full bg-red-50 dark:bg-stone-950 p-3 rounded-xl border border-red-200/60 dark:border-red-900/40 text-left font-mono text-xs text-red-700 dark:text-red-300 max-h-32 overflow-y-auto mb-4 break-words">
              {this.state.error.message || String(this.state.error)}
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-medium transition-colors shadow-sm"
            >
              <RefreshCw size={14} />
              <span>关闭并重试</span>
            </button>
            <button
              type="button"
              onClick={this.handleFullReset}
              className="flex items-center gap-1.5 px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-medium transition-colors"
            >
              <RotateCcw size={14} />
              <span>重置配置并刷新页面</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
