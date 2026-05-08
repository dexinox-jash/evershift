import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatTime(time: string): string {
  // Assuming time is in HH:mm format
  const [hours, minutes] = time.split(":");
  const hour = parseInt(hours, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${minutes} ${ampm}`;
}

export function formatDateTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function getRelativeTime(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - d.getTime()) / 1000);

  if (diffInSeconds < 60) return "just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)}d ago`;
  return formatDate(d);
}

export function getShiftTypeColor(shiftType: string): string {
  const colors: Record<string, string> = {
    DAY: "bg-blue-100 text-blue-800 border-blue-200",
    EVENING: "bg-purple-100 text-purple-800 border-purple-200",
    NIGHT: "bg-indigo-100 text-indigo-800 border-indigo-200",
    WEEKEND: "bg-coral-100 text-coral-800 border-coral-200",
    HOLIDAY: "bg-red-100 text-red-800 border-red-200",
  };
  return colors[shiftType] || "bg-gray-100 text-gray-800 border-gray-200";
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    AVAILABLE: "bg-emerald-100 text-emerald-800 border-emerald-200",
    RESERVED: "bg-amber-100 text-amber-800 border-amber-200",
    CONFIRMED: "bg-teal-100 text-teal-800 border-teal-200",
    COMPLETED: "bg-indigo-100 text-indigo-800 border-indigo-200",
    CANCELLED: "bg-red-100 text-red-800 border-red-200",
    PENDING: "bg-blue-100 text-blue-800 border-blue-200",
  };
  return colors[status] || "bg-gray-100 text-gray-800 border-gray-200";
}

export function getUnitDisplayName(unit: string): string {
  const names: Record<string, string> = {
    ICU: "Intensive Care",
    ER: "Emergency Room",
    MED_SURG: "Med-Surg",
    PEDIATRICS: "Pediatrics",
    ONCOLOGY: "Oncology",
    CARDIAC: "Cardiac",
    ORTHOPEDICS: "Orthopedics",
  };
  return names[unit] || unit;
}

export function getMatchScoreColor(score: number): string {
  if (score >= 90) return "text-emerald-600";
  if (score >= 70) return "text-teal-600";
  if (score >= 50) return "text-amber-600";
  return "text-gray-500";
}

export function getMatchScoreBg(score: number): string {
  if (score >= 90) return "bg-emerald-500";
  if (score >= 70) return "bg-teal-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-gray-400";
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}
