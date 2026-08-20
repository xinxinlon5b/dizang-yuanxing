import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "地藏愿行｜沉浸式地藏法门修学",
  description:
    "读诵地藏三经、沉浸伴音、供养、占察、发愿、记录与回向的本地修学原型。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
