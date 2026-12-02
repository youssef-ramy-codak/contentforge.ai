"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Clapperboard,
  CreditCard,
  Film,
  Heart,
  History,
  Home,
  KeyRound,
  MessageSquareText,
  Send,
  Settings,
} from "lucide-react";
import { useI18n } from "@/components/shared/i18n-provider";
import { Logo } from "@/components/shared/logo";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", icon: Home, labelKey: "dashboard" as const, group: "main" },
  {
    href: "/dashboard/tools/short-video-script",
    icon: Clapperboard,
    labelKey: "shortVideo" as const,
    group: "tools",
  },
  {
    href: "/dashboard/tools/long-video-script",
    icon: Film,
    labelKey: "longVideo" as const,
    group: "tools",
  },
  {
    href: "/dashboard/tools/social-post",
    icon: MessageSquareText,
    labelKey: "socialPost" as const,
    group: "tools",
  },
  {
    href: "/dashboard/publishing",
    icon: Send,
    labelKey: "publishing" as const,
    group: "tools",
    badge: "Beta",
  },
  { href: "/dashboard/history", icon: History, labelKey: "history" as const, group: "lib" },
  {
    href: "/dashboard/favorites",
    icon: Heart,
    labelKey: "favorites" as const,
    group: "lib",
  },
  {
    href: "/dashboard/providers",
    icon: KeyRound,
    labelKey: "providers" as const,
    group: "account",
  },
  { href: "/dashboard/billing", icon: CreditCard, labelKey: "billing" as const, group: "account" },
  { href: "/dashboard/settings", icon: Settings, labelKey: "settings" as const, group: "account" },
];

export function AppSidebar({ collapsed = false }: { collapsed?: boolean }) {
  const pathname = usePathname();
  const { t, locale } = useI18n();

  function labelFor(item: (typeof items)[number]) {
    if (item.labelKey === "publishing") {
      return item.badge ? `${t.common[item.labelKey]} ${item.badge}` : t.common[item.labelKey];
    }
    return item.labelKey === "dashboard" ||
      item.labelKey === "history" ||
      item.labelKey === "favorites" ||
      item.labelKey === "providers" ||
      item.labelKey === "billing" ||
      item.labelKey === "settings"
      ? t.common[item.labelKey]
      : t.nav[item.labelKey];
  }

  const groups = [
    { id: "main", title: locale === "ar" ? "الرئيسية" : "Home" },
    { id: "tools", title: locale === "ar" ? "الأدوات" : "Tools" },
    { id: "lib", title: locale === "ar" ? "المكتبة" : "Library" },
    { id: "account", title: locale === "ar" ? "الحساب" : "Account" },
  ] as const;

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-e border-sidebar-border bg-sidebar text-sidebar-foreground",
        collapsed ? "w-[4.25rem]" : "w-[16.5rem]",
      )}
    >

      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto p-3">
        {groups.map((group) => {
          const groupItems = items.filter((i) => i.group === group.id);
          return (
            <div key={group.id} className="space-y-1">
              {!collapsed ? (
                <p className="px-3 pb-1 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {group.title}
                </p>
              ) : null}
              {groupItems.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                const label = labelFor(item);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={label}
                    className={cn(
                      "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[0.9rem] font-medium transition-all duration-200",
                      active
                        ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                        : "text-muted-foreground hover:bg-primary/5 hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0 transition-transform duration-200", !active && "group-hover:scale-110")} />
                    {!collapsed ? <span className="truncate">{label}</span> : null}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
