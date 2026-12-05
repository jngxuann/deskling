import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deskling | Your little companion for healthier workdays.",
  description:
    "Deskling is a warm, AI-powered desktop wellness and productivity companion. Your little companion for healthier workdays.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FAF6F0] text-[#2F3A33] selection:bg-[#DCE8DF] selection:text-[#2F3A33]">
        {children}
      </body>
    </html>
  );
}
