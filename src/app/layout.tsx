import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { AuthProvider } from "@/components/AuthProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Calorias da Família",
  description: "Registre suas refeições por foto e acompanhe seu saldo calórico do dia.",
  appleWebApp: { capable: true, title: "Calorias", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f7f7f4",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f7f7f4] text-stone-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
