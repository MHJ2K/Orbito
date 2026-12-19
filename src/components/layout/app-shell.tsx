"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { CommandPalette } from "@/components/navigation/command-palette";
import { MobileNav } from "@/components/navigation/mobile-nav";
import { Sidebar } from "@/components/navigation/sidebar";
import { QuickCreateDialog } from "@/components/shared/quick-create-dialog";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <TooltipProvider delayDuration={300}>
      <div className="min-h-dvh text-ink md:flex">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileNav />
          <main className="relative mx-auto w-full max-w-[1340px] flex-1 px-4 pb-28 pt-6 sm:px-6 md:px-8 md:pb-14 md:pt-9 xl:px-10">
            <div key={pathname} className="animate-page-in">
              {children}
            </div>
          </main>
        </div>
      </div>

      <CommandPalette />
      <QuickCreateDialog />
      <Toaster />
    </TooltipProvider>
  );
}
