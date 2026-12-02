"use client";

import * as React from "react";
import { AppSidebar } from "@/components/app/sidebar";
import { AppTopbar } from "@/components/app/topbar";
import { OnboardingBanner } from "@/components/onboarding-banner";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="studio-grid flex min-h-full flex-1 flex-col">
      <OnboardingBanner />
      <AppTopbar onMenuClick={() => setMobileOpen((v) => !v)} />
      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:block">
          <AppSidebar />
        </div>
        {mobileOpen ? (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative h-full w-[17rem] bg-sidebar shadow-2xl">
              <AppSidebar />
            </div>
          </div>
        ) : null}
        <main className="min-w-0 flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
