import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import Shell from "@/components/Shell";

const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "TBO TWIN · Travel Agent Copilot",
  description: "VoyageHack 4.0 prototype: an AI copilot that plans the trip and saves it when plans change.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} antialiased`}>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
