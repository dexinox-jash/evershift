"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { CalendarDays, Repeat, Bell, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface BottomNavProps {
  className?: string;
}

const navItems = [
  {
    href: "/",
    label: "My Shifts",
    icon: CalendarDays,
    ariaLabel: "View your shifts",
  },
  {
    href: "/swaps",
    label: "Find Swaps",
    icon: Repeat,
    ariaLabel: "Find available shift swaps",
  },
  {
    href: "/notifications",
    label: "Alerts",
    icon: Bell,
    ariaLabel: "View notifications",
    badge: 2, // Would come from API
  },
  {
    href: "/profile",
    label: "Profile",
    icon: User,
    ariaLabel: "View your profile",
  },
];

export function BottomNav({ className }: BottomNavProps) {
  const pathname = usePathname();

  return (
    <nav
      className={cn(
        "fixed bottom-0 left-0 right-0 z-50 border-t border-clinical-border bg-white pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.05)]",
        className
      )}
      aria-label="Mobile navigation"
    >
      <div className="flex h-16 items-center justify-around px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex flex-1 flex-col items-center justify-center gap-1 py-2",
                "transition-colors duration-200 touch-target",
                isActive ? "text-teal-600" : "text-gray-400 hover:text-gray-600"
              )}
              aria-label={item.ariaLabel}
              aria-current={isActive ? "page" : undefined}
            >
              <div className="relative">
                <Icon
                  className={cn(
                    "h-6 w-6 transition-transform duration-200",
                    isActive && "scale-110"
                  )}
                />
                {/* Badge for notifications */}
                {item.badge && item.badge > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -right-2 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-coral-500 text-[10px] font-medium text-white"
                    aria-hidden="true"
                  >
                    {item.badge > 9 ? "9+" : item.badge}
                  </motion.span>
                )}
              </div>
              <span
                className={cn(
                  "text-xs font-medium transition-all duration-200",
                  isActive ? "opacity-100" : "opacity-70"
                )}
              >
                {item.label}
              </span>

              {/* Active indicator */}
              {isActive && (
                <motion.div
                  layoutId="bottom-nav-active"
                  className="absolute -top-[1px] left-1/2 h-1 w-12 -translate-x-1/2 rounded-full bg-teal-600"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}

              {/* Touch feedback */}
              <span
                className={cn(
                  "absolute inset-0 rounded-lg transition-colors",
                  "group-active:bg-gray-100"
                )}
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
