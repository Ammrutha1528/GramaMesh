"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import type { ServiceCategory } from "@/types/domain";

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);

  async function load() {
    const res = await fetch("/api/admin/categories", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setCategories(j.data ?? []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/categories", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((j) => {
        if (active && j?.data) setCategories(j.data);
      });
    return () => {
      active = false;
    };
  }, []);

  async function toggleActive(cat: ServiceCategory) {
    await fetch("/api/admin/categories", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cat.id, active: !cat.active }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Service Categories</h1>
        <p className="text-sm text-slate-600">
          Inactive categories are hidden from new bookings while remaining intact in historical records.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <Card key={cat.id}>
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#064E3B]">
                  <CategoryIcon iconKey={cat.icon_key} />
                </div>
                <div>
                  <p className="font-semibold text-sm">{cat.title}</p>
                  <p className="text-xs text-slate-500 capitalize">
                    {cat.type} • {cat.slug}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant={cat.active ? "emerald" : "outline"}
                onClick={() => toggleActive(cat)}
              >
                {cat.active ? "Active" : "Inactive"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
