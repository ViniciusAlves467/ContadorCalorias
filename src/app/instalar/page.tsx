"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  Check,
  Compass,
  Copy,
  Download,
  EllipsisVertical,
  Menu,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { Logo, primaryButton } from "@/components/ui";
import {
  detectPlatform,
  installPromptStore,
  isIosNonSafari,
  isSamsungBrowser,
  isStandalone,
  staticStore,
  triggerInstall,
  type Platform,
} from "@/lib/platform";

type Tab = "ios" | "android";

export default function InstalarPage() {
  const detected = useSyncExternalStore<Platform>(staticStore.subscribe, detectPlatform, () => "unknown");
  const standalone = useSyncExternalStore(staticStore.subscribe, isStandalone, () => false);
  const iosOtherBrowser = useSyncExternalStore(staticStore.subscribe, isIosNonSafari, () => false);
  const samsung = useSyncExternalStore(staticStore.subscribe, isSamsungBrowser, () => false);
  const canPrompt = useSyncExternalStore(
    installPromptStore.subscribe,
    installPromptStore.getSnapshot,
    installPromptStore.getServerSnapshot,
  );
  const [chosen, setChosen] = useState<Tab | null>(null);
  const [copied, setCopied] = useState(false);
  const tab: Tab = chosen ?? (detected === "android" ? "android" : "ios");

  async function share() {
    const url = window.location.origin;
    const data = { title: "Calorias da Família", text: "Nosso contador de calorias:", url };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch {
        /* cancelado: cai para copiar */
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-16 pt-6">
      <header className="mb-8 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-stone-600 hover:bg-white"
        >
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>
        <Logo />
      </header>

      <div className="flex items-center gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700">
          <Smartphone className="h-7 w-7" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Coloque o app na tela inicial</h1>
          <p className="mt-1 text-[15px] text-stone-500">
            Ele abre como um aplicativo, em tela cheia, com um toque.
          </p>
        </div>
      </div>

      {standalone && (
        <p className="mt-6 flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-[15px] font-medium text-emerald-800 ring-1 ring-emerald-200">
          <Check className="h-5 w-5" /> Tudo certo: você já está usando o app pela tela inicial.
        </p>
      )}

      {/* Abas */}
      <div className="mt-8 grid grid-cols-2 rounded-xl bg-stone-200/60 p-1 text-sm font-semibold">
        {(
          [
            ["ios", "iPhone"],
            ["android", "Android"],
          ] as [Tab, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setChosen(value)}
            className={`rounded-lg py-2.5 transition ${tab === value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"}`}
          >
            {label}
            {detected === value && <span className="ml-1.5 text-xs font-normal text-emerald-600">(seu celular)</span>}
          </button>
        ))}
      </div>

      {tab === "ios" ? (
        <section className="mt-6 space-y-3">
          {iosOtherBrowser && (
            <Tip>
              Você está em outro navegador. Funciona melhor no <b>Safari</b>: copie o link, abra o Safari e cole na
              barra de endereço.
            </Tip>
          )}
          <Step n={1} icon={<Compass className="h-5 w-5" />} title="Abra o site no Safari">
            O navegador com o ícone de bússola azul, que já vem no iPhone.
          </Step>
          <Step n={2} icon={<Share className="h-5 w-5" />} title="Toque em Compartilhar">
            É o quadrado com uma seta para cima. Fica na barra de baixo da tela (ou em cima, no iPad). Se não
            aparecer, toque no menu <b>···</b> primeiro.
          </Step>
          <Step n={3} icon={<PlusSquare className="h-5 w-5" />} title={'Escolha "Adicionar à Tela de Início"'}>
            Role a lista para baixo até achar essa opção.
          </Step>
          <Step n={4} icon={<Check className="h-5 w-5" />} title={'Toque em "Adicionar"'}>
            Pronto! O ícone verde <b>Calorias</b> aparece junto com seus outros apps.
          </Step>
        </section>
      ) : (
        <section className="mt-6 space-y-3">
          {canPrompt && (
            <button type="button" onClick={() => triggerInstall()} className={`${primaryButton} mb-2`}>
              <Download className="h-5 w-5" /> Instalar agora
            </button>
          )}
          {samsung ? (
            <>
              <Step n={1} icon={<Menu className="h-5 w-5" />} title="Toque no menu ☰">
                Fica na barra de baixo do Samsung Internet.
              </Step>
              <Step n={2} icon={<PlusSquare className="h-5 w-5" />} title={'Toque em "Adicionar página a"'}>
                E depois em <b>Tela inicial</b>.
              </Step>
              <Step n={3} icon={<Check className="h-5 w-5" />} title={'Confirme em "Adicionar"'}>
                O ícone verde <b>Calorias</b> aparece na sua tela inicial.
              </Step>
            </>
          ) : (
            <>
              <Step n={1} icon={<Compass className="h-5 w-5" />} title="Abra o site no Chrome">
                O navegador padrão da maioria dos Android.
              </Step>
              <Step n={2} icon={<EllipsisVertical className="h-5 w-5" />} title="Toque nos três pontinhos ⋮">
                No canto de cima, à direita da barra de endereço.
              </Step>
              <Step n={3} icon={<PlusSquare className="h-5 w-5" />} title={'Toque em "Adicionar à tela inicial"'}>
                Em alguns celulares a opção aparece como <b>Instalar app</b>.
              </Step>
              <Step n={4} icon={<Check className="h-5 w-5" />} title={'Confirme em "Instalar" ou "Adicionar"'}>
                Pronto! O ícone verde <b>Calorias</b> aparece junto com seus outros apps.
              </Step>
            </>
          )}
        </section>
      )}

      <div className="mt-8 rounded-3xl bg-white p-5 ring-1 ring-stone-200/70">
        <p className="text-[15px] font-medium text-stone-800">Vai mandar para alguém da família?</p>
        <p className="mt-1 text-sm text-stone-500">
          Envie o link do app e o código da família para a pessoa criar a conta.
        </p>
        <button
          type="button"
          onClick={share}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Link copiado" : "Compartilhar link do app"}
        </button>
      </div>
    </main>
  );
}

function Step({
  n,
  icon,
  title,
  children,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200/70">
      <div className="flex flex-col items-center">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
          {icon}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Passo {n}</p>
        <p className="mt-0.5 text-[15px] font-semibold text-stone-900">{title}</p>
        <p className="mt-1 text-sm leading-relaxed text-stone-500">{children}</p>
      </div>
    </div>
  );
}

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800 ring-1 ring-amber-100">
      {children}
    </p>
  );
}
