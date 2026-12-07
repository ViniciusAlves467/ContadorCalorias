"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, Flame, Scale, Smartphone } from "lucide-react";
import { isFamilyMember, useAuth } from "@/components/AuthProvider";
import { ErrorBox, FullScreenLoader, Logo, Spinner, inputClass, primaryButton } from "@/components/ui";
import { familySignup } from "@/lib/api";
import { supabase } from "@/lib/supabase";

type Mode = "login" | "signup";

export default function EntrarPage() {
  const router = useRouter();
  const { loading, session } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && session) router.replace("/");
  }, [loading, session, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
          throw new Error(
            "A senha precisa ter pelo menos uma letra minúscula, uma MAIÚSCULA e um número (ex.: Familia2025).",
          );
        }
        await familySignup({ email, password, name, code });
      }
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        throw new Error(
          signInError.message.includes("Invalid login")
            ? "E-mail ou senha incorretos."
            : signInError.message,
        );
      }
      if (!(await isFamilyMember(data.user.id))) {
        await supabase.auth.signOut();
        setMode("signup");
        throw new Error(
          "Sua conta ainda não faz parte da família. Use \"Criar conta\" com o código da família e a mesma senha.",
        );
      }
      router.replace("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado.");
    } finally {
      setBusy(false);
    }
  }

  if (loading || session) return <FullScreenLoader />;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 py-8 md:flex-row md:items-center md:gap-16">
      <section className="mb-8 md:mb-0 md:flex-1">
        <Logo />
        <h1 className="mt-8 text-3xl font-semibold leading-tight tracking-tight text-stone-900 md:text-5xl">
          Fotografe o prato.
          <br />
          <span className="text-emerald-600">A gente conta as calorias.</span>
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-stone-500">
          Uma ferramenta só para a nossa família: calcule quanto seu corpo gasta por dia e
          veja, refeição por refeição, se está comendo mais ou menos do que gasta.
        </p>
        <ul className="mt-8 hidden space-y-4 md:block">
          {[
            { icon: Scale, text: "Gasto diário calculado com seus dados" },
            { icon: Camera, text: "Calorias estimadas pela foto da comida" },
            { icon: Flame, text: "Saldo do dia: déficit ou superávit" },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[15px] text-stone-600">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-white ring-1 ring-stone-200">
                <Icon className="h-4.5 w-4.5 text-emerald-600" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </section>

      <section className="w-full md:max-w-sm">
        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/70">
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-stone-100 p-1 text-sm font-medium">
            {(["login", "signup"] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`rounded-lg py-2 transition ${
                  mode === m ? "bg-white text-stone-900 shadow-sm" : "text-stone-500"
                }`}
              >
                {m === "login" ? "Entrar" : "Criar conta"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "signup" && (
              <input
                className={inputClass}
                placeholder="Seu nome"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="given-name"
              />
            )}
            <input
              className={inputClass}
              type="email"
              placeholder="E-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <input
              className={inputClass}
              type="password"
              placeholder="Senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
            />
            {mode === "signup" && (
              <p className="-mt-1.5 px-1 text-xs text-stone-400">
                Mínimo 6 caracteres, com letra minúscula, MAIÚSCULA e número.
              </p>
            )}
            {mode === "signup" && (
              <div>
                <input
                  className={inputClass}
                  placeholder="Código da família"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  required
                  autoCapitalize="characters"
                />
                <p className="mt-1.5 px-1 text-xs text-stone-400">
                  Peça o código para quem administra o app.
                </p>
              </div>
            )}

            <ErrorBox message={error} />

            <button type="submit" className={`${primaryButton} mt-2`} disabled={busy}>
              {busy && <Spinner className="h-4 w-4" />}
              {mode === "login" ? "Entrar" : "Criar minha conta"}
            </button>
          </form>
        </div>
        <Link
          href="/instalar"
          className="mt-4 flex items-center justify-center gap-2 rounded-xl py-2 text-sm font-medium text-stone-500 hover:text-emerald-700"
        >
          <Smartphone className="h-4 w-4" /> Como colocar o app na tela inicial
        </Link>
      </section>
    </main>
  );
}
