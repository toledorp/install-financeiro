"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type CatalogItem = { _id: string; nome: string };

export default function CatalogSelect({
  name,
  label,
  endpoint,
  initialValue = "",
}: {
  name: string;
  label: string;
  endpoint: string;
  initialValue?: string;
}) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((result) => {
        if (result.success && Array.isArray(result.data)) setItems(result.data);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [endpoint]);

  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      <select
        name={name}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-10 rounded-md border px-3"
      >
        <option value="">Não informado</option>
        {value && !items.some((item) => item.nome === value) && (
          <option value={value}>{value}</option>
        )}
        {items.map((item) => (
          <option key={item._id} value={item.nome}>
            {item.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
