import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Hi_Label", description: "Hear what is in your packaged food" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14532d" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
