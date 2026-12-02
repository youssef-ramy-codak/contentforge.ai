import type { Metadata } from "next";
import { Cairo, Outfit } from "next/font/google";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { I18nProvider } from "@/components/shared/i18n-provider";
import { MaterialSymbolsLoader } from "@/components/app/favorite-button";
import { Toaster } from "sonner";
import "./globals.css";

/** Arabic-first display + UI — warm, readable, modern */
const cairo = Cairo({
  variable: "--font-cairo",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

/** Latin UI companion */
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "ContentForge",
    template: "%s · ContentForge",
  },
  description:
    "AI content studio for Short Video Scripts, Long Video Scripts, and Social Posts. Bring your own AI keys.",
  icons: {
    icon: [{ url: "/brand/nav-icon.png", type: "image/png" }],
    apple: [{ url: "/brand/nav-icon.png", type: "image/png" }],
  },
  appleWebApp: {
    title: "ContentForge",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange={false}
        >
          <I18nProvider>
            {children}
            <MaterialSymbolsLoader />
            <Toaster richColors position="top-center" />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
