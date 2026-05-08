"use client";

import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface StatsCardProps {
  title: string;
  value: number | string;
  trend?: number;
  trendLabel?: string;
  icon: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  href?: string;
  className?: string;
}

export function StatsCard({
  title,
  value,
  trend,
  trendLabel,
  icon: Icon,
  iconColor = "text-slate-500",
  iconBgColor = "bg-slate-100",
  href,
  className,
}: StatsCardProps) {
  const isPositive = trend !== undefined && trend >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;
  const trendColor = isPositive ? "text-green-600" : "text-red-600";
  const trendBgColor = isPositive ? "bg-green-50" : "bg-red-50";

  const cardContent = (
    <Card
      className={cn(
        "relative overflow-hidden transition-all duration-200",
        href && "cursor-pointer hover:shadow-md hover:border-teal-200",
        className
      )}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <motion.p
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.1 }}
              className="text-3xl font-bold text-slate-800"
            >
              {value}
            </motion.p>
            {trend !== undefined && (
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                    trendBgColor,
                    trendColor
                  )}
                >
                  <TrendIcon className="w-3 h-3" />
                  {Math.abs(trend)}%
                </span>
                {trendLabel && (
                  <span className="text-xs text-slate-400">{trendLabel}</span>
                )}
              </div>
            )}
          </div>
          <div
            className={cn(
              "w-12 h-12 rounded-xl flex items-center justify-center",
              iconBgColor
            )}
          >
            <Icon className={cn("w-6 h-6", iconColor)} />
          </div>
        </div>
      </CardContent>
      {/* Decorative gradient */}
      <div
        className="absolute top-0 right-0 w-32 h-32 opacity-5 -translate-y-1/2 translate-x-1/2 rounded-full"
        style={{
          background: `radial-gradient(circle, currentColor 0%, transparent 70%)`,
        }}
      />
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {cardContent}
      </Link>
    );
  }

  return cardContent;
}
