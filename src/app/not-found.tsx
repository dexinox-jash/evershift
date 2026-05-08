'use client';

/**
 * 404 Not Found Page for ShiftGenie
 * 
 * Features:
 * - User-friendly 404 message
 * - Navigation back to dashboard
 * - Search suggestion
 * - Helpful links
 */

import { Button } from '@/components/ui/button';
import { SearchX, Home, ArrowLeft, HelpCircle } from 'lucide-react';
import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-white rounded-xl shadow-lg p-8 text-center">
        {/* 404 Illustration */}
        <div className="mx-auto w-32 h-32 bg-blue-100 rounded-full flex items-center justify-center mb-6">
          <SearchX className="w-16 h-16 text-blue-600" aria-hidden="true" />
        </div>
        
        {/* 404 Code */}
        <p className="text-6xl font-bold text-gray-200 mb-2">404</p>
        
        {/* Title */}
        <h1 className="text-2xl font-bold text-gray-900 mb-3">
          Page Not Found
        </h1>
        
        {/* Description */}
        <p className="text-gray-600 mb-8">
          Sorry, we couldn&apos;t find the page you&apos;re looking for. 
          It might have been moved, deleted, or you may have typed the URL incorrectly.
        </p>
        
        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
          {/* Back Button */}
          <Button
            variant="outline"
            onClick={() => window.history.back()}
            className="flex items-center gap-2"
            size="lg"
          >
            <ArrowLeft className="w-4 h-4" />
            Go Back
          </Button>
          
          {/* Home Button */}
          <Link href="/dashboard">
            <Button
              className="flex items-center gap-2 w-full sm:w-auto"
              size="lg"
            >
              <Home className="w-4 h-4" />
              Dashboard
            </Button>
          </Link>
        </div>
        
        {/* Help Section */}
        <div className="border-t border-gray-200 pt-6">
          <div className="flex items-center justify-center gap-2 text-gray-600 mb-3">
            <HelpCircle className="w-5 h-5" />
            <span className="font-medium">Need help finding something?</span>
          </div>
          
          {/* Quick Links */}
          <div className="flex flex-wrap justify-center gap-2">
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">
                Dashboard
              </Button>
            </Link>
            <Link href="/shifts">
              <Button variant="ghost" size="sm">
                My Shifts
              </Button>
            </Link>
            <Link href="/swaps">
              <Button variant="ghost" size="sm">
                Swap Requests
              </Button>
            </Link>
            <Link href="/coins">
              <Button variant="ghost" size="sm">
                Coins
              </Button>
            </Link>
          </div>
        </div>
        
        {/* Support Link */}
        <p className="mt-6 text-sm text-gray-500">
          Think this is a mistake?{' '}
          <a
            href="mailto:support@shiftgenie.com"
            className="text-blue-600 hover:text-blue-700 underline"
          >
            Let us know
          </a>
        </p>
      </div>
    </div>
  );
}
