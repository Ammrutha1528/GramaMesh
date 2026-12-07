"use client";

import { useEffect, useState } from "react";
import { Megaphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import type { Announcement } from "@/types/domain";

export default function AdminAnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/announcements", { cache: "no-store" });
    if (res.ok) {
      const j = await res.json();
      setItems(j.data ?? []);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/announcements", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((j) => {
        if (active && j?.data) setItems(j.data);
      });
    return () => {
      active = false;
    };
  }, []);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/admin/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    setBusy(false);
    if (res.ok) {
      setTitle("");
      setBody("");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Village Announcements</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publish New Announcement</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={publish} className="space-y-3">
            <Input
              placeholder="Announcement title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <Textarea
              placeholder="Message for village residents..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
            <Button type="submit" disabled={busy}>
              <Megaphone className="h-4 w-4" />
              Publish Announcement
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {items.map((a) => (
          <Card key={a.id}>
            <CardContent className="p-4">
              <p className="font-semibold">{a.title}</p>
              <p className="mt-1 text-sm text-slate-600">{a.body}</p>
              <p className="mt-2 text-xs text-slate-400">
                Published {new Date(a.published_at).toLocaleString()}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
