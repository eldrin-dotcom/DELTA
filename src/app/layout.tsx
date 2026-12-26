import type { Metadata, Viewport } from "next";
import { SwRegister } from "@/components/sw-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "SYSTEM // 2027",
  description: "Personal transformation engine — daily quests, stats, and progression.",
  applicationName: "SYSTEM // 2027",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SYSTEM // 2027",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-bg text-text-primary selection:bg-accent/25 selection:text-text-primary">
        <SwRegister />
        {children}
      </body>
    </html>
  );
}
