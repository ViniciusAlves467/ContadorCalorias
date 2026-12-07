"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, LogOut, Smartphone } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ErrorBox, FullScreenLoader, Logo, Spinner, inputClass, primaryButton } from "@/components/ui";
import { supabase } from "@/lib/supabase";
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, computeEnergy } from "@/lib/tdee";
import { fmt } from "@/lib/dates";
import type { Session } from "@supabase/supabase-js";
import type { ActivityLevel, Goal, Profile, Sex } from "@/lib/types";

export default function PerfilPage() {
  const router = useRouter();
  const { loading, session, profile } = useAuth();

  useEffect(() => {
    if (!loading && !session) router.replace("/entrar");
  }, [loading, session, router]);

  if (loading || !session) return <FullScreenLoader />;
  return <ProfileForm key={profile?.id ?? "novo"} session={session} profile={profile} />;
}

function ProfileForm({ session, profile }: { session: Session; profile: Profile | null }) {
  const router = useRouter();
  const { refreshProfile, signOut } = useAuth();
  const isOnboarding = !profile;

  const [name, setName] = useState(
    profile?.name ?? ((session.user.user_metadata?.name as string | undefined) ?? ""),
  );
  const [sex, setSex] = useState<Sex | "">(profile?.sex ?? "");
  const [birthDate, setBirthDate] = useState(profile?.birth_date ?? "");
  const [height, setHeight] = useState(profile ? String(profile.height_cm) : "");
  const [weight, setWeight] = useState(profile ? String(profile.weight_kg) : "");
  const [activity, setActivity] = useState<ActivityLevel>(profile?.activity_level ?? "light");
  const [goal, setGoal] = useState<Goal>(profile?.goal ?? "maintain");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const energy = useMemo(() => {
    const h = Number(height.replace(",", "."));
    const w = Number(weight.replace(",", "."));
    if (!sex || !birthDate || !h || !w) return null;
    return computeEnergy({
      sex,
      birth_date: birthDate,
      height_cm: h,
      weight_kg: w,
      activity_level: activity,
      goal,
    });
  }, [sex, birthDate, height, weight, activity, goal]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const h = Number(height.replace(",", "."));
    const w = Number(weight.replace(",", "."));
    if (!sex) return setError("Selecione o sexo biológico.");
    if (!(h >= 80 && h <= 250)) return setError("Altura deve estar entre 80 e 250 cm.");
    if (!(w >= 20 && w <= 350)) return setError("Peso deve estar entre 20 e 350 kg.");
    if (energy && (energy.age < 10 || energy.age > 110)) return setError("Confira a data de nascimento.");

    setBusy(true);
    const { error: upsertError } = await supabase.from("cc_profiles").upsert({
      id: session.user.id,
      name: name.trim(),
      sex,
      birth_date: birthDate,
      height_cm: h,
      weight_kg: w,
      activity_level: activity,
      goal,
    });
    if (upsertError) {
      setBusy(false);
      return setError("Não foi possível salvar. " + upsertError.message);
    }
    if (!profile || Number(profile.weight_kg) !== w) {
      await supabase.from("cc_weight_logs").insert({ weight_kg: w });
    }
    await refreshProfile();
    setBusy(false);
    router.replace("/");
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
      <header className="mb-8 flex items-center justify-between">
        {isOnboarding ? (
          <Logo />
        ) : (
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-stone-600 hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" /> Voltar
          </Link>
        )}
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.replace("/entrar");
          }}
          className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-stone-500 hover:bg-white hover:text-stone-800"
        >
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </header>

      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">
        {isOnboarding ? "Vamos calcular seu gasto diário" : "Seus dados"}
      </h1>
      <p className="mt-2 text-[15px] text-stone-500">
        {isOnboarding
          ? "Com essas informações estimamos quantas calorias seu corpo gasta por dia."
          : "Atualize seu peso sempre que se pesar para manter o cálculo preciso."}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-8">
        <Section title="Sobre você">
          <Field label="Nome">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Sexo biológico">
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["female", "Feminino"],
                  ["male", "Masculino"],
                ] as [Sex, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSex(value)}
                  className={`rounded-xl px-4 py-3 text-[15px] font-medium ring-1 transition ${
                    sex === value
                      ? "bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500"
                      : "bg-stone-50 text-stone-600 ring-stone-200 hover:bg-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Nascimento">
              <input
                className={inputClass}
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                required
                max={new Date().toISOString().slice(0, 10)}
              />
            </Field>
            <Field label="Altura (cm)">
              <input
                className={inputClass}
                inputMode="decimal"
                placeholder="170"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                required
              />
            </Field>
            <Field label="Peso (kg)">
              <input
                className={inputClass}
                inputMode="decimal"
                placeholder="70,5"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                required
              />
            </Field>
          </div>
        </Section>

        <Section title="Nível de atividade">
          <p className="-mt-1 rounded-xl bg-orange-50 px-3 py-2.5 text-sm leading-relaxed text-orange-800 ring-1 ring-orange-100">
            Vai registrar seus treinos no app? Então escolha o nível pela sua <b>rotina sem os treinos</b>{" "}
            (trabalho, deslocamento, tarefas). O gasto de cada exercício é somado à parte, sem contar duas vezes.
          </p>
          <div className="space-y-2">
            {ACTIVITY_OPTIONS.map((opt) => (
              <OptionCard
                key={opt.value}
                selected={activity === opt.value}
                onClick={() => setActivity(opt.value)}
                title={opt.label}
                description={opt.description}
                badge={`×${opt.factor}`}
              />
            ))}
          </div>
        </Section>

        <Section title="Objetivo">
          <div className="grid gap-2 sm:grid-cols-3">
            {GOAL_OPTIONS.map((opt) => (
              <OptionCard
                key={opt.value}
                selected={goal === opt.value}
                onClick={() => setGoal(opt.value)}
                title={opt.label}
                description={opt.description}
              />
            ))}
          </div>
        </Section>

        <div className="rounded-3xl bg-stone-900 p-6 text-white">
          <p className="text-sm text-stone-400">Seu gasto calórico diário estimado</p>
          {energy ? (
            <>
              <p className="mt-1 text-4xl font-semibold tracking-tight">
                {fmt(energy.tdee)} <span className="text-lg font-normal text-stone-400">kcal/dia</span>
              </p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-4 text-sm">
                <div>
                  <p className="text-stone-400">Metabolismo basal</p>
                  <p className="mt-0.5 text-lg font-medium">{fmt(energy.bmr)} kcal</p>
                </div>
                <div>
                  <p className="text-stone-400">Meta de consumo</p>
                  <p className="mt-0.5 text-lg font-medium text-emerald-400">{fmt(energy.target)} kcal</p>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-stone-500">
                Cálculo pela fórmula de Mifflin-St Jeor × fator de atividade. É uma estimativa —
                ajuste com o tempo observando seu peso.
              </p>
            </>
          ) : (
            <p className="mt-2 text-stone-400">Preencha sexo, nascimento, altura e peso.</p>
          )}
        </div>

        <ErrorBox message={error} />

        <button type="submit" className={primaryButton} disabled={busy}>
          {busy && <Spinner className="h-4 w-4" />}
          {isOnboarding ? "Começar a registrar refeições" : "Salvar alterações"}
        </button>
      </form>

      <Link
        href="/instalar"
        className="mt-6 flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium text-emerald-700 hover:bg-white"
      >
        <Smartphone className="h-4 w-4" /> Como colocar o app na tela inicial do celular
      </Link>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-stone-200/70 sm:p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-stone-400">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-stone-700">{label}</span>
      {children}
    </label>
  );
}

function OptionCard({
  selected,
  onClick,
  title,
  description,
  badge,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-start justify-between gap-3 rounded-2xl px-4 py-3.5 text-left ring-1 transition ${
        selected ? "bg-emerald-50 ring-2 ring-emerald-500" : "bg-stone-50 ring-stone-200 hover:bg-white"
      }`}
    >
      <span>
        <span className={`block text-[15px] font-medium ${selected ? "text-emerald-900" : "text-stone-800"}`}>
          {title}
        </span>
        <span className="mt-0.5 block text-sm text-stone-500">{description}</span>
      </span>
      {badge && <span className="mt-0.5 shrink-0 text-xs font-medium text-stone-400">{badge}</span>}
    </button>
  );
}
