import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgriWise | Smart Farm & Crop Assistant",
  description:
    "Farmer-first agricultural intelligence for your fields, crop greenness observations, and voice guidance in Hindi, Hinglish, and English.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-warm-50 font-sans text-forest-900 antialiased selection:bg-limeaccent-400/40 selection:text-forest-950">
        {children}
      </body>
    </html>
  );
}
