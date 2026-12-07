"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./AuthProvider";

/** Redireciona para /entrar ou /perfil quando falta login ou cadastro. */
export function useProfileGuard() {
  const router = useRouter();
  const auth = useAuth();
  const { loading, session, profile } = auth;
  useEffect(() => {
    if (loading) return;
    if (!session) router.replace("/entrar");
    else if (!profile) router.replace("/perfil");
  }, [loading, session, profile, router]);
  return auth;
}
