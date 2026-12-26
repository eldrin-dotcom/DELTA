"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, CheckSquare, Dumbbell, Lock, Settings } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Activity;
  matchPrefixes: string[];
  locked?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/status",
    label: "Status",
    icon: Activity,
    matchPrefixes: ["/status"],
  },
  {
    href: "/quests",
    label: "Quests",
    icon: CheckSquare,
    matchPrefixes: ["/quests", "/board"],
  },
  {
    href: "/train",
    label: "Train",
    icon: Dumbbell,
    matchPrefixes: ["/train"],
    locked: true,
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    matchPrefixes: ["/settings"],
  },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface/95 backdrop-blur-sm"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const isActive = item.matchPrefixes.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
          );
          const Icon = item.icon;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-1 px-2 py-2 text-[11px] font-medium tracking-wide transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  isActive
                    ? "text-accent"
                    : item.locked
                      ? "text-text-muted hover:text-text-secondary"
                      : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 right-4 left-4 h-0.5 bg-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="relative flex items-center justify-center">
                  <Icon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
                  {item.locked && (
                    <Lock
                      className="absolute -top-1 -right-2 h-2.5 w-2.5 text-text-muted"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  )}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
