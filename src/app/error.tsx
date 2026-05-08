'use client';

/**
 * Global Error Boundary for ShiftGenie
 * 
 * Features:
 * - Catches errors in React components
 * - Displays user-friendly error message
 * - Provides retry functionality
 * - Logs errors for debugging
 * - Accessible error display
 */

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';
import Link from 'next/link';

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorBoundaryProps) {
  useEffect(() => {
    // Log error to monitoring service
    console.error('Global error caught:', error);
    
    // Send to error tracking service (e.g., Sentry, LogRocket)
    // if (typeof window !== 'undefined' && window.Sentry) {
    //   window.Sentry.captureException(error);
    // }
    
    // Log additional context
    const errorInfo = {
      message: error.message,
      stack: error.stack,
      digest: error.digest,
      url: typeof window !== 'undefined' ? window.location.href : 'server',
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'server',
      timestamp: new Date().toISOString(),
    };
    
    // Send to your error logging endpoint
    if (typeof window !== 'undefined') {
      fetch('/api/log-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorInfo),
        // Use keepalive to ensure the request completes even if page unloads
        keepalive: true,
      }).catch(console.error);
    }
  }, [error]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
        {/* Error Icon */}
        <div className="mx-auto w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6">
          <AlertTriangle className="w-10 h-10 text-red-600" aria-hidden="true" />
        </div>
        
        {/* Error Title */}
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Something went wrong
        </h1>
        
        {/* Error Message */}
        <p className="text-gray-600 mb-6">
          We apologize for the inconvenience. An unexpected error has occurred.
          Our team has been notified and is working to fix the issue.
        </p>
        
        {/* Error Details (only in development) */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mb-6 p-4 bg-gray-100 rounded-lg text-left">
            <div className="flex items-center gap-2 mb-2 text-gray-700">
              <Bug className="w-4 h-4" />
              <span className="font-semibold text-sm">Error Details (Development Only)</span>
            </div>
            <p className="text-xs text-gray-600 font-mono break-all">
              {error.message}
            </p>
            {error.digest && (
              <p className="text-xs text-gray-500 mt-2">
                Error ID: {error.digest}
              </p>
            )}
          </div>
        )}
        
        {/* Error ID for support (production) */}
        {process.env.NODE_ENV === 'production' && error.digest && (
          <p className="text-sm text-gray-500 mb-6">
            Error Reference: <code className="bg-gray-100 px-2 py-1 rounded">{error.digest}</code>
          </p>
        )}
        
        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {/* Retry Button */}
          <Button
            onClick={reset}
            className="flex items-center gap-2"
            size="lg"
          >
            <RefreshCw className="w-4 h-4" />
            Try Again
          </Button>
          
          {/* Home Button */}
          <Link href="/">
            <Button
              variant="outline"
              className="flex items-center gap-2 w-full sm:w-auto"
              size="lg"
            >
              <Home className="w-4 h-4" />
              Go Home
            </Button>
          </Link>
        </div>
        
        {/* Support Link */}
        <p className="mt-6 text-sm text-gray-500">
          Need help?{' '}
          <a
            href="mailto:support@shiftgenie.com"
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Contact Support
          </a>
        </p>
      </div>
    </div>
  );
}
