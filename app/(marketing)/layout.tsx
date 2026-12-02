import { MarketingNavbar } from "@/components/marketing/navbar";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <MarketingNavbar />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
