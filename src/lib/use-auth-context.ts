"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export type ClientAuthContext = {
  username: string;
  role: "admin" | "viewer";
};

export function useAuthContext() {
  const [context, setContext] = useState<ClientAuthContext | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch("/api/auth/me", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (active && response.ok && result.success) setContext(result.data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  return { context, loading, canEdit: context?.role === "admin" };
}
