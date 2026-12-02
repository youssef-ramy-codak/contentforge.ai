"use client";

import { motion } from "framer-motion";

export function AuthShell({
  children,
}: {
  children: React.ReactNode;
  mode?: "login" | "signup";
}) {
  return (
    <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-background px-4 py-10 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse 50% 40% at 50% 0%, color-mix(in oklab, var(--primary) 12%, transparent), transparent 60%),
            linear-gradient(180deg, var(--background), color-mix(in oklab, var(--muted) 35%, var(--background)))
          `,
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative z-10 w-full max-w-[26rem]"
      >
        {children}
      </motion.div>
    </main>
  );
}
