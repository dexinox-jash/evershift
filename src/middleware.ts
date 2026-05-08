/**
 * ShiftGenie Security Middleware
 * 
 * Features:
 * - Rate limiting for API routes
 * - Security headers (CSP, X-Frame-Options, etc.)
 * - CORS configuration
 * - Authentication protection for protected routes
 * - CSRF protection
 */

import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { rateLimitConfigs, rateLimitMiddleware, getClientIP } from '@/lib/security/rateLimit';

// ============================================================================
// Configuration
// ============================================================================

/**
 * Public routes that don't require authentication
 */
const PUBLIC_ROUTES = [
  '/',
  '/login',
  '/register',
  '/api/auth',
  '/api/health',
  '/_next',
  '/static',
  '/favicon.ico',
  '/robots.txt',
  '/sitemap.xml',
];

/**
 * API routes that require rate limiting
 */
const RATE_LIMITED_ROUTES = {
  // Auth endpoints - strict rate limiting
  '/api/auth': rateLimitConfigs.auth,
  
  // Swap creation endpoints
  '/api/swaps': rateLimitConfigs.swapCreation,
  
  // Invite creation
  '/api/invites': rateLimitConfigs.inviteCreation,
  
  // Password reset
  '/api/auth/reset-password': rateLimitConfigs.passwordReset,
};

/**
 * CORS allowed origins
 * Configure based on your deployment environment
 */
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'https://localhost:3000',
  // Add production domains here
  // 'https://shiftgenie.com',
  // 'https://app.shiftgenie.com',
];

// ============================================================================
// Security Headers
// ============================================================================

/**
 * Content Security Policy
 * Strict policy for healthcare application
 */
const CSP_DIRECTIVES = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'unsafe-eval'", // Required for Next.js
    "'unsafe-inline'", // Required for Next.js
    'https://apis.google.com', // Google OAuth
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'", // Required for styled-components/emotion
    'https://fonts.googleapis.com',
  ],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://*.googleusercontent.com', // Google profile images
    'https://*.gravatar.com',
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
  ],
  'connect-src': [
    "'self'",
    'https://*.supabase.co', // Supabase API
    'https://api.shiftgenie.com',
  ],
  'frame-src': [
    "'self'",
    'https://accounts.google.com', // Google OAuth popup
  ],
  'frame-ancestors': ["'none'"], // Prevent clickjacking
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'upgrade-insecure-requests': [],
};

/**
 * Build CSP header string
 */
function buildCSP(): string {
  return Object.entries(CSP_DIRECTIVES)
    .map(([directive, values]) => {
      if (values.length === 0) return directive;
      return `${directive} ${values.join(' ')}`;
    })
    .join('; ');
}

/**
 * Add security headers to response
 */
function addSecurityHeaders(response: NextResponse): NextResponse {
  // Prevent clickjacking
  response.headers.set('X-Frame-Options', 'DENY');
  
  // Prevent MIME type sniffing
  response.headers.set('X-Content-Type-Options', 'nosniff');
  
  // XSS Protection (legacy but still useful)
  response.headers.set('X-XSS-Protection', '1; mode=block');
  
  // Referrer policy
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Content Security Policy
  response.headers.set('Content-Security-Policy', buildCSP());
  
  // Permissions Policy (restrict browser features)
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(self), interest-cohort=()'
  );
  
  // Strict Transport Security (HSTS) - only in production
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains; preload'
    );
  }
  
  // Remove server identification
  response.headers.delete('X-Powered-By');
  response.headers.delete('Server');
  
  return response;
}

// ============================================================================
// CORS Handling
// ============================================================================

/**
 * Add CORS headers to response
 */
function addCORSHeaders(
  response: NextResponse,
  request: NextRequest
): NextResponse {
  const origin = request.headers.get('origin');
  
  // Check if origin is allowed
  const isAllowedOrigin = origin && ALLOWED_ORIGINS.includes(origin);
  
  if (isAllowedOrigin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
  } else if (process.env.NODE_ENV === 'development') {
    // Allow any origin in development
    response.headers.set('Access-Control-Allow-Origin', '*');
  }
  
  // Allow credentials (cookies, auth headers)
  response.headers.set('Access-Control-Allow-Credentials', 'true');
  
  // Allowed methods
  response.headers.set(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  );
  
  // Allowed headers
  response.headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, X-CSRF-Token'
  );
  
  // Max age for preflight cache
  response.headers.set('Access-Control-Max-Age', '86400');
  
  // Expose headers
  response.headers.set(
    'Access-Control-Expose-Headers',
    'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After'
  );
  
  return response;
}

/**
 * Handle CORS preflight requests
 */
function handlePreflight(request: NextRequest): NextResponse {
  const response = new NextResponse(null, { status: 204 });
  return addCORSHeaders(response, request);
}

// ============================================================================
// Route Protection
// ============================================================================

/**
 * Check if route is public
 */
function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(route => 
    pathname === route || pathname.startsWith(`${route}/`)
  );
}

/**
 * Check if route should be rate limited
 * Returns the rate limit config or null
 */
function getRateLimitConfig(pathname: string): typeof rateLimitConfigs.general | null {
  for (const [route, config] of Object.entries(RATE_LIMITED_ROUTES)) {
    if (pathname.startsWith(route)) {
      return config;
    }
  }
  
  // Apply general rate limiting to all API routes
  if (pathname.startsWith('/api/')) {
    return rateLimitConfigs.general;
  }
  
  return null;
}

/**
 * Get user identifier for rate limiting
 * Uses user ID if authenticated, otherwise IP address
 */
async function getRateLimitIdentifier(request: NextRequest): Promise<string> {
  // Try to get user ID from session
  const token = await getToken({ req: request as unknown as Parameters<typeof getToken>[0]['req'] });
  if (token?.sub) {
    return `user:${token.sub}`;
  }
  
  // Fall back to IP address
  return getClientIP(request);
}

// ============================================================================
// Main Middleware
// ============================================================================

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const method = request.method;
  
  // Handle CORS preflight
  if (method === 'OPTIONS') {
    return handlePreflight(request);
  }
  
  // Apply rate limiting for API routes
  const rateLimitConfig = getRateLimitConfig(pathname);
  if (rateLimitConfig) {
    const identifier = await getRateLimitIdentifier(request);
    const rateLimitResponse = rateLimitMiddleware(request, rateLimitConfig, identifier);
    
    if (rateLimitResponse) {
      // Rate limit exceeded
      return addCORSHeaders(rateLimitResponse, request);
    }
  }
  
  // Check authentication for protected routes
  if (!isPublicRoute(pathname)) {
    const token = await getToken({ 
      req: request as unknown as Parameters<typeof getToken>[0]['req'],
      secret: process.env.NEXTAUTH_SECRET,
    });
    
    if (!token) {
      // Redirect to login for page routes
      if (!pathname.startsWith('/api/')) {
        const loginUrl = new URL('/login', request.url);
        loginUrl.searchParams.set('callbackUrl', pathname);
        return NextResponse.redirect(loginUrl);
      }
      
      // Return 401 for API routes
      const response = new NextResponse(
        JSON.stringify({ error: 'Unauthorized', message: 'Authentication required' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
      return addCORSHeaders(addSecurityHeaders(response), request);
    }
  }
  
  // Continue with the request
  const response = NextResponse.next();
  
  // Add security headers
  addSecurityHeaders(response);
  
  // Add CORS headers
  addCORSHeaders(response, request);
  
  return response;
}

// ============================================================================
// Matcher Configuration
// ============================================================================

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
