import { useState, useCallback } from 'react';

export interface CadFeedbackState {
  hasError: boolean;
  errorDetails?: string;
  output?: string;
  timestamp?: number;
}

export function useCadFeedback() {
  const [feedback, setFeedback] = useState<CadFeedbackState | null>(null);
  const [isDiagnosing, setIsDiagnosing] = useState(false);

  const reportFeedback = useCallback((hasError: boolean, errorDetails?: string, output?: string) => {
    setFeedback({
      hasError,
      errorDetails,
      output,
      timestamp: Date.now()
    });
  }, []);

  const clearFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    feedback,
    isDiagnosing,
    setIsDiagnosing,
    reportFeedback,
    clearFeedback
  };
}

export default useCadFeedback;
