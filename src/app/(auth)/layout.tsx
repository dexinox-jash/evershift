/**
 * Auth Layout for ShiftGenie
 * 
 * Features:
 * - Clean, centered layout for auth pages
 * - No navigation (focused auth experience)
 * - Logo and branding
 * - Responsive design
 * - Accessibility support
 */

import { ReactNode } from 'react';
import Link from 'next/link';
import { CalendarCheck } from 'lucide-react';

interface AuthLayoutProps {
  children: ReactNode;
}

export default function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex flex-col">
      {/* Header with Logo */}
      <header className="w-full p-6">
        <div className="max-w-md mx-auto">
          <Link 
            href="/" 
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 transition-colors"
          >
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <CalendarCheck className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold">ShiftGenie</span>
          </Link>
        </div>
      </header>
      
      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md">
          {children}
        </div>
      </main>
      
      {/* Footer */}
      <footer className="w-full p-6 text-center">
        <div className="max-w-md mx-auto">
          <p className="text-sm text-gray-500">
            &copy; {new Date().getFullYear()} ShiftGenie. All rights reserved.
          </p>
          <div className="mt-2 flex justify-center gap-4 text-sm">
            <Link 
              href="/privacy" 
              className="text-gray-500 hover:text-gray-700 transition-colors"
            >
              Privacy Policy
            </Link>
            <Link 
              href="/terms" 
              className="text-gray-500 hover:text-gray-700 transition-colors"
            >
              Terms of Service
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
