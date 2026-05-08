/**
 * Global Loading State for ShiftGenie
 * 
 * Features:
 * - Skeleton UI for better perceived performance
 * - Loading spinner with animation
 * - Accessible loading indicator
 * - Brand-consistent design
 */

import { Loader2 } from 'lucide-react';

export default function GlobalLoading() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="text-center">
        {/* Loading Spinner */}
        <div className="relative mb-6">
          {/* Outer ring */}
          <div className="w-16 h-16 border-4 border-blue-100 rounded-full" />
          
          {/* Spinning inner ring */}
          <div className="absolute inset-0">
            <Loader2 
              className="w-16 h-16 text-blue-600 animate-spin" 
              aria-hidden="true"
            />
          </div>
        </div>
        
        {/* Loading Text */}
        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          Loading ShiftGenie
        </h2>
        
        {/* Subtitle */}
        <p className="text-gray-500">
          Please wait while we prepare your experience...
        </p>
        
        {/* Progress dots */}
        <div className="mt-6 flex justify-center gap-1">
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-blue-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
        
        {/* Screen reader only text */}
        <span className="sr-only">
          Loading, please wait
        </span>
      </div>
    </div>
  );
}
