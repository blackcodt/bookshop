import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { AppShell } from "@/components/AppShell";
import { RoleGate } from "@/components/RoleGate";
import { useAuth } from "@/hooks/useAuth";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { calcCommission } from "@/lib/commission";

const search = z.object({
  tab: z
    .enum(["overview", "users", "services", "styles", "tools", "stats", "settings", "appearance", "theme", "statements"])
    .optional(),
});

export const Route = createFileRoute("/admin")({
  validateSearch: search,
  component: () => (
    <RoleGate allow={["admin", "management"]}>
      <Admin />
    </RoleGate>
  ),
});

function fmtMoney(n: number) {
  return "₦" + (n || 0).toLocaleString();
}

function Admin() {
  const { user } = useAuth();
  const { tab } = Route.useSearch();
  const isAdmin = user?.role === "admin";

  return (
    <AppShell title={isAdmin ? "Admin" : "Management"} back="/dashboard">
      <Tabs defaultValue={tab || "overview"} className="w-full">
        <TabsList className="w-full overflow-x-auto flex flex-wrap h-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          {isAdmin && <TabsTrigger value="users">Users</TabsTrigger>}
          {isAdmin && <TabsTrigger value="services">Services</TabsTrigger>}
          {isAdmin && <TabsTrigger value="styles">Styles</TabsTrigger>}
          <TabsTrigger value="tools">Tools</TabsTrigger>
          <TabsTrigger value="stats">Tool stats</TabsTrigger>
          <TabsTrigger value="statements">Statements</TabsTrigger>
          {isAdmin && <TabsTrigger value="settings">Settings</TabsTrigger>}
          {isAdmin && <TabsTrigger value="appearance">Appearance</TabsTrigger>}
          {isAdmin && <TabsTrigger value="theme">Theme</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview">
          <Overview />
        </TabsContent>
        {isAdmin && (
          <TabsContent value="users">
            <Users />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="services">
            <Services />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="styles">
            <Styles />
          </TabsContent>
        )}
        <TabsContent value="tools">
          <ToolsTab isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="stats">
          <ToolStats />
        </TabsContent>
        {isAdmin && (
          <TabsContent value="settings">
            <SettingsTab />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="appearance">
            <AppearanceTab />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="theme">
            <ThemeTab />
          </TabsContent>
        )}
        <TabsContent value="statements">
          <StatementsTab />
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}

// ===================== Overview (shop totals) =====================
function Overview() {
  const supabase = useSupabaseClient();
  const [data, setData] = useState<{
    revenue: number;
    commissions: number;
    net: number;
    perStaff: Array<{ name: string; revenue: number; commission: number }>;
  }>({ revenue: 0, commissions: 0, net: 0, perStaff: [] });

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const { data: rows } = await supabase
        .from("records")
        .select("price,commission,staff_id");
      const { data: profs } = await supabase.from("profiles").select("id,display_name");
      const map = Object.fromEntries((profs ?? []).map((p) => [p.id, p.display_name]));
      const agg: Record<string, { revenue: number; commission: number; name: string }> = {};
      let revenue = 0,
        commissions = 0;
      for (const r of rows ?? []) {
        revenue += r.price;
        commissions += r.commission;
        const k = r.staff_id;
        agg[k] = agg[k] || { revenue: 0, commission: 0, name: map[k] || "—" };
        agg[k].revenue += r.price;
        agg[k].commission += r.commission;
      }
      setData({
        revenue,
        commissions,
        net: revenue - commissions,
        perStaff: Object.values(agg).sort((a, b) => b.revenue - a.revenue),
      });
    })();
  }, [supabase]);

  return (
    <div className="space-y-4 pt-4">
      <div className="grid grid-cols-3 gap-2">
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Revenue</p>
          <p className="font-bold">{fmtMoney(data.revenue)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Commissions</p>
          <p className="font-bold text-emerald-600">{fmtMoney(data.commissions)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Net to shop</p>
          <p className="font-bold text-primary">{fmtMoney(data.net)}</p>
        </Card>
      </div>
      <div>
        <h3 className="font-semibold mb-2">Per staff</h3>
        <div className="space-y-2">
          {data.perStaff.map((s) => (
            <div
              key={s.name}
              className="flex items-center justify-between p-3 rounded-lg border bg-card"
            >
              <p className="font-medium">{s.name}</p>
              <div className="text-right text-sm">
                <p>{fmtMoney(s.revenue)} revenue</p>
                <p className="text-emerald-600">+{fmtMoney(s.commission)} commission</p>
                <p className="text-xs text-muted-foreground">
                  Net to shop: {fmtMoney(s.revenue - s.commission)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===================== Users =====================
function Users() {
  const supabase = useSupabaseClient();
  const [users, setUsers] = useState<Array<{ id: string; name: string; role: string }>>(
    [],
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"staff" | "management">("staff");
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!supabase) return;
    const { data: profs } = await supabase.from("profiles").select("id,display_name");
    const { data: roles } = await supabase.from("user_roles").select("user_id,role");
    const map: Record<string, string[]> = {};
    for (const r of roles ?? []) (map[r.user_id] = map[r.user_id] || []).push(r.role);
    setUsers(
      (profs ?? []).map((p) => ({
        id: p.id,
        name: p.display_name,
        role: (map[p.id] || ["staff"])
          .sort((a, b) =>
            ["admin", "management", "staff"].indexOf(a) -
            ["admin", "management", "staff"].indexOf(b),
          )[0],
      })),
    );
  }
  useEffect(() => {
    load();
  }, [supabase]);

  async function create() {
    if (!supabase) return;
    setBusy(true);
    try {
      // Create user via signup (trigger creates profile + default staff role)
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      });
      if (error) throw error;
      const uid = data.user?.id;
      if (uid) {
        await supabase.from("profiles").update({ display_name: name }).eq("id", uid);
        if (role !== "staff") {
          await supabase.from("user_roles").insert({ user_id: uid, role });
          // remove default staff role if upgraded
          await supabase
            .from("user_roles")
            .delete()
            .eq("user_id", uid)
            .eq("role", "staff");
        }
      }
      toast.success("User created");
      setEmail("");
      setPassword("");
      setName("");
      setRole("staff");
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Create user</h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Display name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as any)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="staff">Staff</SelectItem>
                <SelectItem value="management">Management</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label>Password</Label>
            <Input
              type="text"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
        <Button onClick={create} disabled={busy || !email || !password || !name}>
          Create user
        </Button>
      </Card>

      <div className="space-y-2">
        {users.map((u) => (
          <div
            key={u.id}
            className="flex items-center justify-between p-3 rounded-lg border bg-card"
          >
            <div>
              <p className="font-medium">{u.name}</p>
              <p className="text-xs text-muted-foreground capitalize">{u.role}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===================== Services =====================
function Services() {
  const supabase = useSupabaseClient();
  const [list, setList] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("scissors");
  async function load() {
    if (!supabase) return;
    const { data } = await supabase.from("services").select("*").order("name");
    setList(data || []);
  }
  useEffect(() => {
    load();
  }, [supabase]);
  async function add() {
    if (!supabase) return;
    const { error } = await supabase.from("services").insert({ name, icon });
    if (error) return toast.error(error.message);
    setName("");
    load();
  }
  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-2">
        <h3 className="font-semibold">Add service</h3>
        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder="Service name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Select value={icon} onValueChange={setIcon}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="scissors">Scissors</SelectItem>
              <SelectItem value="sparkles">Sparkles</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={add} disabled={!name}>
          Add
        </Button>
      </Card>
      <div className="space-y-2">
        {list.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between p-3 rounded-lg border bg-card"
          >
            <p>{s.name}</p>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (!supabase) return;
                await supabase
                  .from("services")
                  .update({ active: !s.active })
                  .eq("id", s.id);
                load();
              }}
            >
              {s.active ? "Disable" : "Enable"}
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===================== Styles =====================
function Styles() {
  const supabase = useSupabaseClient();
  const [list, setList] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [priceChild, setPriceChild] = useState("");
  const [priceJuvenile, setPriceJuvenile] = useState("");
  const [priceAdult, setPriceAdult] = useState("");
  const [serviceId, setServiceId] = useState<string>("");
  async function load() {
    if (!supabase) return;
    const { data } = await supabase.from("styles").select("*").order("name");
    setList(data || []);
    const { data: s } = await supabase.from("services").select("id,name").order("name");
    setServices(s || []);
    if (s && s.length && !serviceId) setServiceId(s[0].id);
  }
  useEffect(() => {
    load();
  }, [supabase]);
  async function add() {
    if (!supabase) return;
    const c = parseInt(priceChild || "0", 10);
    const j = parseInt(priceJuvenile || "0", 10);
    const a = parseInt(priceAdult || "0", 10);
    const { error } = await supabase
      .from("styles")
      .insert({
        name,
        default_price: a || j || c || 0,
        default_price_child: c,
        default_price_juvenile: j,
        default_price_adult: a,
        service_id: serviceId,
      });
    if (error) return toast.error(error.message);
    setName("");
    setPriceChild("");
    setPriceJuvenile("");
    setPriceAdult("");
    load();
  }
  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-2">
        <h3 className="font-semibold">Add style</h3>
        <Input
          placeholder="Style name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-3 gap-2">
          <div>
            <Label className="text-xs">Child ₦</Label>
            <Input
              type="number"
              placeholder="100"
              value={priceChild}
              onChange={(e) => setPriceChild(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">Juvenile ₦</Label>
            <Input
              type="number"
              placeholder="200"
              value={priceJuvenile}
              onChange={(e) => setPriceJuvenile(e.target.value)}
            />
          </div>
          <div>
            <Label className="text-xs">Adult ₦</Label>
            <Input
              type="number"
              placeholder="300"
              value={priceAdult}
              onChange={(e) => setPriceAdult(e.target.value)}
            />
          </div>
        </div>
        <Select value={serviceId} onValueChange={setServiceId}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {services.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={add} disabled={!name}>
          Add style
        </Button>
      </Card>
      <div className="space-y-2">
        {list.map((s) => (
          <div
            key={s.id}
            className="p-3 rounded-lg border bg-card"
          >
            <p className="font-medium">{s.name}</p>
            <p className="text-xs text-muted-foreground">
              Child ₦{s.default_price_child ?? 0} · Juvenile ₦
              {s.default_price_juvenile ?? 0} · Adult ₦{s.default_price_adult ?? 0}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===================== Tools =====================
function ToolsTab({ isAdmin }: { isAdmin: boolean }) {
  const supabase = useSupabaseClient();
  const [tools, setTools] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [cost, setCost] = useState("");
  async function load() {
    if (!supabase) return;
    const { data } = await supabase.from("tools").select("*").order("created_at", { ascending: false });
    setTools(data || []);
  }
  useEffect(() => {
    load();
  }, [supabase]);
  async function add() {
    if (!supabase) return;
    const c = parseInt(cost || "0", 10);
    const { error } = await supabase
      .from("tools")
      .insert({ name, cost: c });
    if (error) return toast.error(error.message);
    // Also log purchase
    await supabase.from("tool_purchases").insert({
      tool_name: name,
      qty: 1,
      unit_cost: c,
    });
    setName("");
    setCost("");
    load();
  }
  async function finish(id: string) {
    if (!supabase) return;
    await supabase
      .from("tools")
      .update({ status: "finished", finished_at: new Date().toISOString() })
      .eq("id", id);
    load();
  }
  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-2">
        <h3 className="font-semibold">Add tool (purchase)</h3>
        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder="Tool name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            type="number"
            placeholder="Cost (₦)"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
        </div>
        <Button onClick={add} disabled={!name}>
          Record purchase
        </Button>
      </Card>
      <div className="space-y-2">
        {tools.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between p-3 rounded-lg border bg-card"
          >
            <div>
              <p className="font-medium">{t.name}</p>
              <p className="text-xs text-muted-foreground">
                {t.status} · ₦{t.cost}
              </p>
            </div>
            {t.status === "in_use" && (
              <Button size="sm" variant="outline" onClick={() => finish(t.id)}>
                Mark finished
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// ===================== Tool stats =====================
function ToolStats() {
  const supabase = useSupabaseClient();
  const [stats, setStats] = useState<
    Array<{
      id: string;
      name: string;
      uses: number;
      revenue: number;
      lifespanDays: number | null;
      daysInUse: number;
      status: string;
      usesPerDay: number;
      avgPeerLifespanDays: number | null;
      avgPeerUses: number | null;
      projectedDaysLeft: number | null;
      projectedUsesLeft: number | null;
    }>
  >([]);
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const { data: tools } = await supabase.from("tools").select("*");
      const { data: rt } = await supabase.from("record_tools").select("tool_id,record_id");
      const { data: recs } = await supabase.from("records").select("id,price");
      const recMap = Object.fromEntries((recs ?? []).map((r: any) => [r.id, r.price]));
      const useMap: Record<string, { uses: number; revenue: number }> = {};
      for (const row of rt ?? []) {
        const m = (useMap[row.tool_id] = useMap[row.tool_id] || { uses: 0, revenue: 0 });
        m.uses += 1;
        m.revenue += recMap[row.record_id] || 0;
      }
      const allTools = tools ?? [];
      const peer: Record<string, { lifespans: number[]; uses: number[] }> = {};
      for (const t of allTools) {
        if (t.status === "finished" && t.finished_at) {
          const days = Math.max(
            1,
            Math.round(
              (new Date(t.finished_at).getTime() - new Date(t.purchased_at).getTime()) /
                86_400_000,
            ),
          );
          const u = useMap[t.id]?.uses || 0;
          const k = t.name.toLowerCase();
          peer[k] = peer[k] || { lifespans: [], uses: [] };
          peer[k].lifespans.push(days);
          peer[k].uses.push(u);
        }
      }
      const avg = (arr: number[]) =>
        arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

      setStats(
        allTools.map((t: any) => {
          const u = useMap[t.id] || { uses: 0, revenue: 0 };
          const daysInUse = Math.max(
            1,
            Math.round(
              ((t.finished_at ? new Date(t.finished_at).getTime() : Date.now()) -
                new Date(t.purchased_at).getTime()) /
                86_400_000,
            ),
          );
          const lifespanDays = t.finished_at ? daysInUse : null;
          const usesPerDay = u.uses / daysInUse;
          const k = t.name.toLowerCase();
          const avgPeerLifespanDays = peer[k] ? avg(peer[k].lifespans) : null;
          const avgPeerUses = peer[k] ? avg(peer[k].uses) : null;
          let projectedDaysLeft: number | null = null;
          let projectedUsesLeft: number | null = null;
          if (t.status === "in_use" && avgPeerLifespanDays != null) {
            projectedDaysLeft = Math.max(0, Math.round(avgPeerLifespanDays - daysInUse));
          }
          if (t.status === "in_use" && avgPeerUses != null) {
            projectedUsesLeft = Math.max(0, Math.round(avgPeerUses - u.uses));
          }
          return {
            id: t.id,
            name: t.name,
            ...u,
            lifespanDays,
            daysInUse,
            status: t.status,
            usesPerDay: Math.round(usesPerDay * 10) / 10,
            avgPeerLifespanDays:
              avgPeerLifespanDays != null ? Math.round(avgPeerLifespanDays) : null,
            avgPeerUses: avgPeerUses != null ? Math.round(avgPeerUses) : null,
            projectedDaysLeft,
            projectedUsesLeft,
          };
        }),
      );
    })();
  }, [supabase]);
  return (
    <div className="space-y-2 pt-4">
      {stats.map((t) => (
        <div key={t.id} className="p-3 rounded-lg border bg-card">
          <div className="flex items-center justify-between">
            <p className="font-medium">{t.name}</p>
            <p className="text-xs text-muted-foreground capitalize">
              {t.status.replace("_", " ")}
            </p>
          </div>
          <div className="grid grid-cols-2 text-xs text-muted-foreground mt-1 gap-1">
            <span>Uses: {t.uses}</span>
            <span>Revenue: {fmtMoney(t.revenue)}</span>
            <span>
              {t.lifespanDays != null
                ? `Lasted ${t.lifespanDays}d`
                : `In use ${t.daysInUse}d`}
            </span>
            <span>~{t.usesPerDay}/day</span>
            {t.avgPeerLifespanDays != null && (
              <span>Avg life: {t.avgPeerLifespanDays}d</span>
            )}
            {t.avgPeerUses != null && <span>Avg uses: {t.avgPeerUses}</span>}
          </div>
          {t.status === "in_use" &&
            (t.projectedDaysLeft != null || t.projectedUsesLeft != null) && (
              <div className="mt-2 p-2 rounded bg-accent text-xs">
                <p className="font-medium">Projection</p>
                {t.projectedDaysLeft != null && (
                  <p>~ {t.projectedDaysLeft} day(s) left before expected end</p>
                )}
                {t.projectedUsesLeft != null && (
                  <p>~ {t.projectedUsesLeft} more service(s) before it likely finishes</p>
                )}
              </div>
            )}
          {t.status === "in_use" && t.avgPeerLifespanDays == null && (
            <p className="mt-2 text-xs text-muted-foreground">
              No finished history yet — projection appears once a tool of this name is
              marked finished.
            </p>
          )}
        </div>
      ))}
      {stats.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-10">
          No tools yet.
        </p>
      )}
    </div>
  );
}

// ===================== Settings =====================
function SettingsTab() {
  const supabase = useSupabaseClient();
  const [divisor, setDivisor] = useState(3);
  const [step, setStep] = useState(100);
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("settings")
      .select("value")
      .eq("key", "commission")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) {
          setDivisor((data.value as any).divisor);
          setStep((data.value as any).round_step);
        }
      });
  }, [supabase]);
  async function save() {
    if (!supabase) return;
    const { error } = await supabase
      .from("settings")
      .update({ value: { divisor, round_step: step }, updated_at: new Date().toISOString() })
      .eq("key", "commission");
    if (error) return toast.error(error.message);
    toast.success("Saved");
  }
  const [testPrice, setTestPrice] = useState("");
  const testNum = parseInt(testPrice || "0", 10);
  const testCommission = calcCommission(testNum, divisor, step);
  const presetPrices = [200, 300, 500, 800, 1000, 1500];
  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Commission formula</h3>
        <p className="text-xs text-muted-foreground">
          commission = floor((price ÷ divisor) ÷ step) × step
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label>Divisor</Label>
            <Input
              type="number"
              value={divisor}
              onChange={(e) => setDivisor(parseInt(e.target.value || "1", 10))}
            />
          </div>
          <div>
            <Label>Round step (₦)</Label>
            <Input
              type="number"
              value={step}
              onChange={(e) => setStep(parseInt(e.target.value || "1", 10))}
            />
          </div>
        </div>
        <Button onClick={save}>Save</Button>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Preview</h3>
        <p className="text-xs text-muted-foreground">
          Test how a price translates to commission with the values above (saved or not).
        </p>
        <div>
          <Label htmlFor="test-price">Price (₦)</Label>
          <Input
            id="test-price"
            type="number"
            placeholder="e.g. 500"
            value={testPrice}
            onChange={(e) => setTestPrice(e.target.value)}
          />
        </div>
        {testNum > 0 && (
          <div className="rounded-lg bg-accent p-3 text-sm">
            <p>
              Price: <span className="font-semibold">{fmtMoney(testNum)}</span>
            </p>
            <p>
              Staff commission:{" "}
              <span className="font-semibold text-emerald-600">
                {fmtMoney(testCommission)}
              </span>
            </p>
            <p>
              Shop keeps:{" "}
              <span className="font-semibold">{fmtMoney(testNum - testCommission)}</span>
            </p>
          </div>
        )}
        <div>
          <p className="text-xs text-muted-foreground mb-1">Quick test prices</p>
          <div className="grid grid-cols-3 gap-2 text-xs">
            {presetPrices.map((p) => {
              const c = calcCommission(p, divisor, step);
              return (
                <div key={p} className="rounded border p-2">
                  <p className="font-medium">{fmtMoney(p)}</p>
                  <p className="text-emerald-600">+{fmtMoney(c)}</p>
                </div>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
}

// ===================== Appearance =====================
function AppearanceTab() {
  const supabase = useSupabaseClient();
  const [appName, setAppName] = useState("Skyline");
  const [iconUrl, setIconUrl] = useState<string | null>(null);
  const [slides, setSlides] = useState<
    Array<{ image_url: string | null; title: string; body: string }>
  >([
    { image_url: null, title: "", body: "" },
    { image_url: null, title: "", body: "" },
    { image_url: null, title: "", body: "" },
  ]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("settings")
      .select("key,value")
      .in("key", ["branding", "intro_slides"])
      .then(({ data }) => {
        for (const row of data ?? []) {
          if (row.key === "branding" && row.value) {
            const v = row.value as any;
            setAppName(v.app_name || "Skyline");
            setIconUrl(v.app_icon_url || null);
          }
          if (row.key === "intro_slides" && Array.isArray(row.value)) {
            const arr = row.value as any[];
            setSlides([0, 1, 2].map((i) => arr[i] || { image_url: null, title: "", body: "" }));
          }
        }
      });
  }, [supabase]);

  async function uploadFile(file: File, path: string): Promise<string | null> {
    if (!supabase) return null;
    const ext = file.name.split(".").pop() || "png";
    const filename = `${path}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("app-assets")
      .upload(filename, file, { upsert: true, contentType: file.type });
    if (error) {
      toast.error(error.message);
      return null;
    }
    const { data } = supabase.storage.from("app-assets").getPublicUrl(filename);
    return data.publicUrl;
  }

  async function onIconUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("icon");
    const url = await uploadFile(file, "icon");
    if (url) setIconUrl(url);
    setBusy(null);
  }

  async function onSlideUpload(i: number, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("slide-" + i);
    const url = await uploadFile(file, `slide-${i}`);
    if (url) {
      setSlides((s) => s.map((sl, idx) => (idx === i ? { ...sl, image_url: url } : sl)));
    }
    setBusy(null);
  }

  async function save() {
    if (!supabase) return;
    setBusy("save");
    const b = await supabase
      .from("settings")
      .update({
        value: { app_name: appName, app_icon_url: iconUrl },
        updated_at: new Date().toISOString(),
      })
      .eq("key", "branding");
    const s = await supabase
      .from("settings")
      .update({ value: slides as any, updated_at: new Date().toISOString() })
      .eq("key", "intro_slides");
    setBusy(null);
    if (b.error || s.error) {
      toast.error((b.error || s.error)?.message || "Save failed");
    } else {
      toast.success("Appearance saved");
    }
  }

  return (
    <div className="space-y-4 pt-4">
      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">App identity</h3>
        <div>
          <Label>App name</Label>
          <Input value={appName} onChange={(e) => setAppName(e.target.value)} />
        </div>
        <div>
          <Label>App icon</Label>
          <div className="flex items-center gap-3 mt-1">
            {iconUrl ? (
              <img src={iconUrl} alt="" className="h-14 w-14 rounded-md object-cover border" />
            ) : (
              <div className="h-14 w-14 rounded-md bg-muted grid place-items-center text-xs text-muted-foreground">
                None
              </div>
            )}
            <Input
              type="file"
              accept="image/*"
              onChange={onIconUpload}
              disabled={busy === "icon"}
            />
          </div>
        </div>
      </Card>

      <Card className="p-4 space-y-3">
        <h3 className="font-semibold">Intro slides</h3>
        <p className="text-xs text-muted-foreground">
          Three slides shown the first time someone opens the app.
        </p>
        {slides.map((sl, i) => (
          <div key={i} className="rounded-lg border p-3 space-y-2">
            <p className="text-sm font-medium">Slide {i + 1}</p>
            <div className="flex items-center gap-3">
              {sl.image_url ? (
                <img
                  src={sl.image_url}
                  alt=""
                  className="h-20 w-20 rounded-md object-cover border"
                />
              ) : (
                <div className="h-20 w-20 rounded-md bg-muted grid place-items-center text-[10px] text-muted-foreground">
                  No image
                </div>
              )}
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => onSlideUpload(i, e)}
                disabled={busy === "slide-" + i}
              />
            </div>
            <Input
              placeholder="Slide title (optional)"
              value={sl.title}
              onChange={(e) =>
                setSlides((s) =>
                  s.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                )
              }
            />
            <Input
              placeholder="Slide caption (optional)"
              value={sl.body}
              onChange={(e) =>
                setSlides((s) =>
                  s.map((x, idx) => (idx === i ? { ...x, body: e.target.value } : x)),
                )
              }
            />
          </div>
        ))}
      </Card>

      <Button onClick={save} disabled={busy === "save"} className="w-full">
        Save appearance
      </Button>
    </div>
  );
}
