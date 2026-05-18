import { createFileRoute, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RoleGate } from "@/components/RoleGate";
import { useAuth } from "@/hooks/useAuth";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/service/$serviceId/records")({
  component: () => (
    <RoleGate allow={["admin", "management", "staff"]}>
      <Records />
    </RoleGate>
  ),
});

interface Row {
  id: string;
  created_at: string;
  price: number;
  commission: number;
  customer_type: string;
  paid: boolean;
  payment_method: string | null;
  pending_remark: string | null;
}

function fmtMoney(n: number) {
  return "₦" + (n || 0).toLocaleString();
}

function Records() {
  const { serviceId } = useParams({ from: "/service/$serviceId/records" });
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
        "id,created_at,price,commission,customer_type,paid,payment_method,pending_remark",
      )
      .eq("service_id", serviceId)
      .eq("staff_id", user.userId)
      .order("created_at", { ascending: false })
      .then(({ data }) => data && setRows(data as any));
  }, [user, serviceId, supabase]);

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

  const grouped = useMemo(() => {
    const g = new Map<string, Row[]>();
    for (const r of filtered) {
      const d = new Date(r.created_at).toDateString();
      g.set(d, [...(g.get(d) || []), r]);
    }
    return Array.from(g.entries());
  }, [filtered]);

  const totalPrice = filtered.reduce((s, r) => s + r.price, 0);
  const totalCom = filtered.reduce((s, r) => s + r.commission, 0);

  return (
    <AppShell title="Your records" back={`/service/${serviceId}`}>
      <div className="space-y-4">
        <Card className="p-3 grid grid-cols-2 gap-2 text-center">
          <div>
            <p className="text-xs text-muted-foreground">Revenue</p>
            <p className="font-semibold">{fmtMoney(totalPrice)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Commission</p>
            <p className="font-semibold text-emerald-600">{fmtMoney(totalCom)}</p>
          </div>
        </Card>
        <div className="grid grid-cols-3 gap-2">
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            placeholder="From"
          />
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="To"
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search…"
          />
        </div>
        {grouped.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-10">
            No records match.
          </p>
        )}
        {grouped.map(([date, list]) => (
          <div key={date} className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{date}</span>
              <span>
                {list.length} · {fmtMoney(list.reduce((s, r) => s + r.price, 0))}
              </span>
            </div>
            {list.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-card"
              >
                <div className="text-sm">
                  <p className="font-medium capitalize">
                    {r.customer_type}{" "}
                    <span className="text-xs text-muted-foreground">
                      · {new Date(r.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {r.paid ? r.payment_method : `Pending — ${r.pending_remark || ""}`}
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
          </div>
        ))}
      </div>
    </AppShell>
  );
}
