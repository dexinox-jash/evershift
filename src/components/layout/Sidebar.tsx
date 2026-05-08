"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Repeat,
  Bell,
  User,
  Settings,
  LogOut,
  Stethoscope,
  Coins,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";

interface SidebarProps {
  user?: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    shiftCoins?: number;
  };
  className?: string;
}

const navItems = [
  {
    href: "/",
    label: "My Shifts",
    icon: CalendarDays,
    description: "View and manage your shifts",
  },
  {
    href: "/swaps",
    label: "Find Swaps",
    icon: Repeat,
    description: "Browse available shifts",
  },
  {
    href: "/notifications",
    label: "Notifications",
    icon: Bell,
    description: "Swap requests and updates",
  },
  {
    href: "/profile",
    label: "Profile",
    icon: User,
    description: "Your account settings",
  },
];

export function Sidebar({ user, className }: SidebarProps) {
  const pathname = usePathname();

  return (
    <div
      className={cn(
        "fixed left-0 top-0 z-40 h-screen w-64 border-r border-clinical-border bg-white",
        className
      )}
    >
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-clinical-border px-6">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700">
            <Stethoscope className="h-5 w-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-bold text-teal-700">ShiftGenie</span>
            <span className="text-xs text-clinical-muted">v2.0</span>
          </div>
        </Link>
      </div>

      {/* User info */}
      <div className="border-b border-clinical-border p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100">
            {user?.image ? (
              <img
                src={user.image}
                alt={user.name || "User"}
                className="h-12 w-12 rounded-full object-cover"
              />
            ) : (
              <span className="text-lg font-semibold text-teal-700">
                {user?.name?.charAt(0) || "U"}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-clinical-text">
              {user?.name || "Nurse User"}
            </p>
            <p className="truncate text-xs text-clinical-muted">
              {user?.email || "nurse@hospital.com"}
            </p>
          </div>
        </div>

        {/* ShiftCoin balance */}
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-gradient-to-r from-coral-50 to-coral-100 px-3 py-2">
          <Coins className="h-4 w-4 text-coral-600" />
          <span className="text-sm font-medium text-coral-700">
            {user?.shiftCoins ?? 0} ShiftCoins
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4" aria-label="Main navigation">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-all duration-200",
                "focus-ring touch-target",
                isActive
                  ? "bg-teal-50 text-teal-700"
                  : "text-clinical-muted hover:bg-gray-50 hover:text-clinical-text"
              )}
              aria-current={isActive ? "page" : undefined}
              aria-label={item.description}
            >
              <Icon
                className={cn(
                  "h-5 w-5 transition-colors",
                  isActive ? "text-teal-600" : "text-gray-400 group-hover:text-gray-600"
                )}
              />
              <span>{item.label}</span>
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute left-0 h-8 w-1 rounded-r-full bg-teal-600"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom actions */}
      <div className="absolute bottom-0 left-0 right-0 border-t border-clinical-border bg-white p-4">
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-clinical-muted transition-all",
            "hover:bg-gray-50 hover:text-clinical-text focus-ring touch-target"
          )}
        >
          <Settings className="h-5 w-5" />
          <span>Settings</span>
        </Link>
        <Button
          variant="ghost"
          className="mt-1 w-full justify-start gap-3 text-sm font-medium text-clinical-muted hover:bg-red-50 hover:text-red-600"
          onClick={() => signOut({ callbackUrl: "/login" })}
          aria-label="Sign out of your account"
        >
          <LogOut className="h-5 w-5" />
          <span>Sign Out</span>
        </Button>
      </div>
    </div>
  );
}
