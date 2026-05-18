import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RoleGate } from "@/components/RoleGate";
import { useAuth } from "@/hooks/useAuth";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

export const Route = createFileRoute("/me")({
  component: () => (
    <RoleGate allow={["admin", "management", "staff"]}>
      <Me />
    </RoleGate>
  ),
});

function fmtMoney(n: number) {
  return "₦" + (n || 0).toLocaleString();
}

interface Row {
  id: string;
  price: number;
  commission: number;
  created_at: string;
  paid: boolean;
  payment_method: string | null;
  pending_remark: string | null;
  customer_type: string;
}

function Me() {
  const { user } = useAuth();
  const supabase = useSupabaseClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!user || !supabase) return;
    supabase
      .from("records")
      .select(
        "id,price,commission,created_at,paid,payment_method,pending_remark,customer_type",
      )
      .eq("staff_id", user.userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => data && setRows(data as any));
  }, [user, supabase]);

  const stats = useMemo(() => {
    const now = new Date();
    const sToday = new Date(now);
    sToday.setHours(0, 0, 0, 0);
    const sYest = new Date(sToday);
    sYest.setDate(sYest.getDate() - 1);
    const sWeek = new Date(sToday);
    sWeek.setDate(sWeek.getDate() - 7);
    const sMonth = new Date(sToday);
    sMonth.setDate(sMonth.getDate() - 30);
    let today = 0,
      yest = 0,
      week = 0,
      month = 0,
      all = 0;
    for (const r of rows) {
      all += r.commission;
      const d = new Date(r.created_at);
      if (d >= sToday) today += r.commission;
      else if (d >= sYest) yest += r.commission;
      if (d >= sWeek) week += r.commission;
      if (d >= sMonth) month += r.commission;
    }
    return { today, yest, week, month, all };
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (from && new Date(r.created_at) < new Date(from)) return false;
      if (to && new Date(r.created_at) > new Date(to + "T23:59:59")) return false;
      if (q) {
        const hay = `${r.customer_type} ${r.payment_method ?? ""} ${
          r.pending_remark ?? ""
        }`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });
  }, [rows, from, to, q]);

  return (
    <AppShell title="My account" back="/dashboard">
      <Tabs defaultValue="commission" className="w-full">
        <TabsList>
          <TabsTrigger value="commission">Commission</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
        </TabsList>
        <TabsContent value="commission" className="pt-4 space-y-3">
          <Card className="p-4 bg-primary text-primary-foreground">
            <p className="text-xs opacity-80">All-time commission</p>
            <p className="text-3xl font-bold">{fmtMoney(stats.all)}</p>
          </Card>
          <div className="grid grid-cols-2 gap-2">
            <Card className="p-3">
              <p className="text-xs text-muted-foreground">Today</p>
              <p className="font-semibold">{fmtMoney(stats.today)}</p>
            </Card>
            <Card className="p-3">
              <p className="text-xs text-muted-foreground">Yesterday</p>
              <p className="font-semibold">{fmtMoney(stats.yest)}</p>
            </Card>
            <Card className="p-3">
              <p className="text-xs text-muted-foreground">Last 7 days</p>
              <p className="font-semibold">{fmtMoney(stats.week)}</p>
            </Card>
            <Card className="p-3">
              <p className="text-xs text-muted-foreground">Last 30 days</p>
              <p className="font-semibold">{fmtMoney(stats.month)}</p>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="transactions" className="pt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            <Input
              placeholder="Search…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            {filtered.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-card"
              >
                <div className="text-sm">
                  <p className="font-medium capitalize">{r.customer_type}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(r.created_at).toLocaleString()} ·{" "}
                    {r.paid ? r.payment_method : "Pending"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{fmtMoney(r.price)}</p>
                  <p className="text-xs text-emerald-600">
                    +{fmtMoney(r.commission)}
                  </p>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-10">
                Nothing here yet.
              </p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}
