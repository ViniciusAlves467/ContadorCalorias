"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Smartphone, X } from "lucide-react";
import { bannerDismissedStore, dismissBanner, isStandalone, staticStore } from "@/lib/platform";

/** Aviso na tela principal para colocar o app na tela inicial do celular */
export function InstallBanner() {
  const dismissed = useSyncExternalStore(
    bannerDismissedStore.subscribe,
    bannerDismissedStore.getSnapshot,
    bannerDismissedStore.getServerSnapshot,
  );
  const standalone = useSyncExternalStore(staticStore.subscribe, isStandalone, () => true);
  if (dismissed || standalone) return null;

  return (
    <div className="animate-fade mt-6 flex items-center gap-3 rounded-2xl bg-emerald-600 py-3 pl-4 pr-2 text-white shadow-sm shadow-emerald-600/20">
      <Smartphone className="h-5 w-5 shrink-0" />
      <Link href="/instalar" className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">Coloque o app na tela inicial</span>
        <span className="block text-sm text-emerald-50/90">Veja como fazer no iPhone ou Android →</span>
      </Link>
      <button
        type="button"
        onClick={dismissBanner}
        aria-label="Dispensar"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-emerald-50 hover:bg-white/15"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
