import { NextAuthOptions } from 'next-auth';
import { PrismaAdapter } from '@auth/prisma-adapter';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { UserRole } from '@prisma/client';
import { prisma } from './prisma';

// Credentials validation schema
const credentialsSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// Extend NextAuth types
declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string | null;
      role: UserRole;
      facilityId: string | null;
      facilityName: string | null;
    };
  }

  interface User {
    role: UserRole;
    facilityId: string | null;
    facilityName: string | null;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
    facilityId: string | null;
    facilityName: string | null;
  }
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as any,
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  cookies: {
    sessionToken: {
      name: process.env.NODE_ENV === 'production' 
        ? '__Secure-next-auth.session-token' 
        : 'next-auth.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    callbackUrl: {
      name: process.env.NODE_ENV === 'production'
        ? '__Secure-next-auth.callback-url'
        : 'next-auth.callback-url',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
    csrfToken: {
      name: process.env.NODE_ENV === 'production'
        ? '__Host-next-auth.csrf-token'
        : 'next-auth.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'nurse@facility.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        try {
          // Validate credentials format
          const validatedCredentials = credentialsSchema.safeParse(credentials);
          
          if (!validatedCredentials.success) {
            throw new Error('Invalid credentials format');
          }

          const { email, password } = validatedCredentials.data;

          // Find user with facility info
          const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase() },
            include: {
              facility: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          });

          if (!user) {
            throw new Error('Invalid email or password');
          }

          // Verify password
          if (!user.password) {
            throw new Error('Invalid email or password');
          }
          const isPasswordValid = await bcrypt.compare(password, user.password);

          if (!isPasswordValid) {
            throw new Error('Invalid email or password');
          }

          // Return user data for JWT
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role as UserRole,
            facilityId: user.facility?.id || null,
            facilityName: user.facility?.name || null,
          };
        } catch (error) {
          console.error('Authorization error:', error);
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.facilityId = user.facilityId;
        token.facilityName = user.facilityName;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.facilityId = token.facilityId;
        session.user.facilityName = token.facilityName;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      console.log(`User signed in: ${user.email}`);
    },
    async signOut({ token }) {
      console.log(`User signed out: ${token.email}`);
    },
  },
};

// Helper function to get current session
export async function getSession() {
  const { getServerSession } = await import('next-auth');
  return getServerSession(authOptions);
}

// Helper function to get current user
export async function getCurrentUser() {
  const session = await getSession();
  return session?.user;
}

// Helper function to check if user is manager
export async function isManager() {
  const user = await getCurrentUser();
  return user?.role === UserRole.MANAGER;
}

// Helper function to require authentication
export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Unauthorized');
  }
  return user;
}

// Helper function to require manager role
export async function requireManager() {
  const user = await requireAuth();
  if (user.role !== UserRole.MANAGER) {
    throw new Error('Forbidden: Manager access required');
  }
  return user;
}
