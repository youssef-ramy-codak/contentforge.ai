import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";

type LogoVariant = "nav" | "mark" | "auth" | "footer";

export function Logo({
  className,
  href = "/dashboard",
  variant = "nav",
  showWordmark,
}: {
  className?: string;
  href?: string;
  variant?: LogoVariant;
  /** Override: show ContentForge text beside the mark */
  showWordmark?: boolean;
}) {
  const withWordmark =
    showWordmark ?? (variant === "nav" || variant === "footer");

  if (variant === "auth") {
    return (
      <Link
        href={href}
        aria-label="ContentForge"
        className={cn("group inline-flex flex-col items-center", className)}
      >
        <span className="relative h-[5.5rem] w-[5.5rem] overflow-hidden rounded-2xl shadow-[0_16px_40px_-18px_rgba(37,99,235,0.65)] ring-1 ring-primary/15 transition group-hover:ring-primary/45 sm:h-28 sm:w-28">
          <Image
            src="/brand/nav-icon.jpg"
            alt="ContentForge"
            fill
            sizes="112px"
            className="object-contain"
            priority
            unoptimized
          />
        </span>
      </Link>
    );
  }

  const markSize = variant === "footer" ? 40 : variant === "mark" ? 32 : 36;

  return (
    <Link
      href={href}
      aria-label="ContentForge"
      className={cn("group inline-flex items-center gap-2.5 text-foreground", className)}
    >
      <span
        className="relative shrink-0 overflow-hidden rounded-xl shadow-[0_8px_24px_-12px_rgba(37,99,235,0.55)] ring-1 ring-primary/15 transition group-hover:ring-primary/40"
        style={{ width: markSize, height: markSize }}
      >
        <Image
          src="/brand/nav-icon.jpg"
          alt=""
          fill
          sizes={`${markSize}px`}
          className="object-contain"
          priority={variant === "nav"}
          unoptimized
        />
      </span>

      {withWordmark ? (
        <span
          className={cn(
            "font-semibold tracking-tight",
            variant === "footer" ? "text-sm" : "text-[1.05rem]",
          )}
        >
          Content<span className="text-primary">Forge</span>
        </span>
      ) : null}
    </Link>
  );
}
