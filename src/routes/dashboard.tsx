import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { RoleGate } from "@/components/RoleGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { cacheGet, cacheSet } from "@/lib/offline-cache";
import { Scissors, Sparkles, Plus, Settings, Users } from "lucide-react";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/dashboard")({
  component: () => (
    <RoleGate allow={["admin", "management", "staff"]}>
      <DashboardInner />
    </RoleGate>
  ),
});

interface Service {
  id: string;
  name: string;
  icon: string;
}
interface RecentRow {
  id: string;
  price: number;
  commission: number;
  created_at: string;
  customer_type: string;
  staff_name?: string;
}

const ICONS: Record<string, any> = { scissors: Scissors, sparkles: Sparkles };

function fmtMoney(n: number) {
  return "₦" + (n || 0).toLocaleString();
}

function DashboardInner() {
  const { user } = useAuth();
  const supabase = useSupabaseClient();
  const [services, setServices] = useState<Service[]>(
    () => cacheGet<Service[]>("services") || [],
  );
  const [recent, setRecent] = useState<RecentRow[]>([]);
  const [todayCom, setTodayCom] = useState(0);
  const [yesterdayCom, setYesterdayCom] = useState(0);
  const [totalCom, setTotalCom] = useState(0);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("services")
      .select("id,name,icon")
      .eq("active", true)
      .order("name")
      .then(({ data }) => {
        if (data) {
          setServices(data);
          cacheSet("services", data);
        }
      });
  }, [supabase]);

  useEffect(() => {
    if (!user || !supabase) return;
    // Recent: role-aware
    let q = supabase
      .from("records")
      .select("id,price,commission,created_at,customer_type,staff_id")
      .order("created_at", { ascending: false })
      .limit(8);
    if (user.role === "staff") q = q.eq("staff_id", user.userId);
    q.then(async ({ data }) => {
      if (!data) return;
      const ids = Array.from(new Set(data.map((r) => r.staff_id)));
      const { data: profs } = await supabase
        .from("profiles")
        .select("id,display_name")
        .in("id", ids);
      const map = Object.fromEntries((profs ?? []).map((p) => [p.id, p.display_name]));
      setRecent(
        data.map((r) => ({
          id: r.id,
          price: r.price,
          commission: r.commission,
          created_at: r.created_at,
          customer_type: r.customer_type,
          staff_name: map[r.staff_id] || "—",
        })),
      );
    });

    // Commission totals (own)
    const startToday = new Date();
    startToday.setHours(0, 0, 0, 0);
    const startYest = new Date(startToday);
    startYest.setDate(startYest.getDate() - 1);

    supabase
      .from("records")
      .select("commission,created_at")
      .eq("staff_id", user.userId)
      .then(({ data }) => {
        if (!data) return;
        let t = 0,
          y = 0,
          all = 0;
        for (const r of data) {
          all += r.commission;
          const d = new Date(r.created_at);
          if (d >= startToday) t += r.commission;
          else if (d >= startYest) y += r.commission;
        }
        setTodayCom(t);
        setYesterdayCom(y);
        setTotalCom(all);
      });
  }, [user, supabase]);

  return (
    <AppShell title="Dashboard">
      <div className="space-y-5">
        <div>
          <p className="text-sm text-muted-foreground">Welcome back</p>
          <h2 className="text-2xl font-bold">{user?.displayName}</h2>
          <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
        </div>

        <Card className="p-4 bg-primary text-primary-foreground">
          <p className="text-xs opacity-80">Total commission</p>
          <p className="text-3xl font-bold mt-1">{fmtMoney(totalCom)}</p>
          <div className="grid grid-cols-2 mt-3 gap-2">
            <div>
              <p className="text-xs opacity-80">Today</p>
              <p className="font-semibold">{fmtMoney(todayCom)}</p>
            </div>
            <div>
              <p className="text-xs opacity-80">Yesterday</p>
              <p className="font-semibold">{fmtMoney(yesterdayCom)}</p>
            </div>
          </div>
        </Card>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-semibold">Shop services</h3>
            {user?.role === "admin" && (
              <Link
                to="/admin"
                search={{ tab: "services" }}
                className="text-xs text-primary"
              >
                Manage
              </Link>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            {services.map((s) => {
              const Icon = ICONS[s.icon] || Scissors;
              return (
                <Link
                  key={s.id}
                  to="/service/$serviceId"
                  params={{ serviceId: s.id }}
                  className="rounded-xl border bg-card p-3 flex flex-col items-center gap-2 hover:bg-accent transition"
                >
                  <Icon className="h-6 w-6 text-primary" />
                  <span className="text-xs font-medium text-center">{s.name}</span>
                </Link>
              );
            })}
            {user?.role === "admin" && (
              <Link
                to="/admin"
                search={{ tab: "services" }}
                className="rounded-xl border border-dashed p-3 flex flex-col items-center gap-2 text-muted-foreground hover:bg-accent"
              >
                <Plus className="h-6 w-6" />
                <span className="text-xs">Add</span>
              </Link>
            )}
          </div>
        </div>

        <div>
          <h3 className="font-semibold mb-2">Recent transactions</h3>
          {recent.length === 0 && (
            <p className="text-sm text-muted-foreground py-6 text-center">
              No records yet.
            </p>
          )}
          <div className="space-y-2">
            {recent.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between p-3 rounded-lg border bg-card"
              >
                <div>
                  <p className="text-sm font-medium">{r.staff_name}</p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {r.customer_type} · {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{fmtMoney(r.price)}</p>
                  <p className="text-xs text-emerald-600">+{fmtMoney(r.commission)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Link
            to="/me"
            className="flex-1 rounded-lg border p-3 text-sm flex items-center justify-center gap-2 hover:bg-accent"
          >
            <Users className="h-4 w-4" /> My account
          </Link>
          {(user?.role === "admin" || user?.role === "management") && (
            <Link
              to="/admin"
              className="flex-1 rounded-lg border p-3 text-sm flex items-center justify-center gap-2 hover:bg-accent"
            >
              <Settings className="h-4 w-4" />{" "}
              {user.role === "admin" ? "Admin" : "Management"}
            </Link>
          )}
        </div>
      </div>
    </AppShell>
  );
}
