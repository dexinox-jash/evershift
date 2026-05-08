"use client";

import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { BottomNav } from "@/components/layout/BottomNav";
import { Sidebar } from "@/components/layout/Sidebar";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { data: session, status } = useSession();

  // Show loading state while checking session
  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-clinical-offwhite">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <Loader2 className="h-10 w-10 animate-spin text-teal-600" />
          <p className="text-sm text-clinical-muted">Loading ShiftGenie...</p>
        </motion.div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (status === "unauthenticated") {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-clinical-offwhite">
      {/* Desktop Sidebar - hidden on mobile */}
      <aside className="hidden lg:block">
        <Sidebar user={session?.user} />
      </aside>

      {/* Main content area */}
      <div className="flex flex-1 flex-col lg:ml-64">
        {/* Header */}
        <Header user={session?.user} />

        {/* Main content */}
        <main className="flex-1 pb-24 pt-16 lg:pb-8 lg:pt-20">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          >
            {children}
          </motion.div>
        </main>

        {/* Mobile Bottom Navigation */}
        <BottomNav className="lg:hidden" />
      </div>
    </div>
  );
}
