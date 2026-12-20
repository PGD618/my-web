import { Geist, Geist_Mono, Noto_Serif_SC } from "next/font/google";
import { OwnerSessionProvider } from "@/shared/auth/OwnerSessionProvider";
import { CommandPalette } from "@/shared/components/CommandPalette";
import { NavSidebar } from "@/shared/layout/NavSidebar";
import { MotionShell } from "@/shared/motion/MotionShell";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const notoSerifSC = Noto_Serif_SC({
  variable: "--font-noto-serif-sc",
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
});

export default function RootLayoutView({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="zh-CN"
      suppressHydrationWarning
      className={`dark h-full ${geistSans.variable} ${geistMono.variable} ${notoSerifSC.variable}`}
    >
      <body
        className="font-sans bg-zinc-950 text-zinc-200 h-full overflow-hidden flex antialiased"
        suppressHydrationWarning
      >
        <OwnerSessionProvider>
          <MotionShell>
            <NavSidebar />
            <CommandPalette />
            <main className="flex-1 h-full relative flex flex-col min-w-0 overflow-hidden pb-12 md:pb-0">
              {children}
            </main>
          </MotionShell>
        </OwnerSessionProvider>
      </body>
    </html>
  );
}
