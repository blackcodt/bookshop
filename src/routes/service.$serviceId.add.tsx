import { createFileRoute, useParams, useRouter } from "@tanstack/react-router";
import { useEffect, useState, useMemo } from "react";
import { AppShell } from "@/components/AppShell";
import { RoleGate } from "@/components/RoleGate";
import { useAuth } from "@/hooks/useAuth";
import { useOnline } from "@/hooks/useOnline";
import { useSupabaseClient } from "@/lib/supabase-browser";
import {
  Card,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { calcCommission } from "@/lib/commission";
import { cacheGet, cacheSet, queuePush } from "@/lib/offline-cache";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { flushQueue } from "@/lib/sync";

export const Route = createFileRoute("/service/$serviceId/add")({
  component: () => (
    <RoleGate allow={["admin", "management", "staff"]}>
      <AddRecord />
    </RoleGate>
  ),
});

interface Staff {
  id: string;
  display_name: string;
}
interface Style {
  id: string;
  name: string;
  service_id: string | null;
  default_price: number;
  default_price_child?: number;
  default_price_juvenile?: number;
  default_price_adult?: number;
}
interface Tool {
  id: string;
  name: string;
  status: string;
}

const PRICE_MIN: Record<string, number> = { child: 100, juvenile: 200, adult: 300 };

function AddRecord() {
  const { serviceId } = useParams({ from: "/service/$serviceId/add" });
  const { user } = useAuth();
  const online = useOnline();
  const router = useRouter();
  const supabase = useSupabaseClient();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [styles, setStyles] = useState<Style[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [settings, setSettings] = useState<{ divisor: number; round_step: number }>({
    divisor: 3,
    round_step: 100,
  });
  const [backdate, setBackdate] = useState<Date | undefined>(undefined);

  // Hydrate from cache after mount (avoids SSR/hydration mismatch)
  useEffect(() => {
    const cs = cacheGet<Staff[]>("staff");
    if (cs) setStaffList(cs);
    const cy = cacheGet<Style[]>("styles");
    if (cy) setStyles(cy);
    const ct = cacheGet<Tool[]>("tools");
    if (ct) setTools(ct);
    const cc = cacheGet<{ divisor: number; round_step: number }>("commission");
    if (cc) setSettings(cc);
  }, []);

  const [staffId, setStaffId] = useState<string>("");
  const [customerType, setCustomerType] = useState<"child" | "juvenile" | "adult">(
    "adult",
  );
  const [price, setPrice] = useState<string>("");
  const [paid, setPaid] = useState<"paid" | "pending">("paid");
  const [paymentMethod, setPaymentMethod] = useState<"transfer" | "cash">("cash");
  const [remark, setRemark] = useState("");
  const [styleId, setStyleId] = useState<string>("");
  const [toolIds, setToolIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) setStaffId(user.userId);
  }, [user]);

  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("profiles")
      .select("id,display_name")
      .eq("active", true)
      .then(({ data }) => {
        if (data) {
          setStaffList(data);
          cacheSet("staff", data);
        }
      });
    supabase
      .from("styles")
      .select("id,name,service_id,default_price,default_price_child,default_price_juvenile,default_price_adult")
      .eq("active", true)
      .then(({ data }) => {
        if (data) {
          setStyles(data);
          cacheSet("styles", data);
        }
      });
    supabase
      .from("tools")
      .select("id,name,status")
      .eq("status", "in_use")
      .then(({ data }) => {
        if (data) {
          setTools(data);
          cacheSet("tools", data);
        }
      });
    supabase
      .from("settings")
      .select("value")
      .eq("key", "commission")
      .maybeSingle()
      .then(({ data }) => {
        if (data?.value) {
          setSettings(data.value as any);
          cacheSet("commission", data.value);
        }
      });
  }, [supabase]);

  const filteredStyles = useMemo(
    () => styles.filter((s) => !s.service_id || s.service_id === serviceId),
    [styles, serviceId],
  );

  const priceNum = parseInt(price || "0", 10);
  const minPrice = PRICE_MIN[customerType];
  const commission = calcCommission(priceNum, settings.divisor, settings.round_step);

  // Auto-fill price from the selected style's per-customer-type default
  useEffect(() => {
    if (!styleId) return;
    const s = styles.find((x) => x.id === styleId);
    if (!s) return;
    const def =
      customerType === "child"
        ? s.default_price_child
        : customerType === "juvenile"
          ? s.default_price_juvenile
          : s.default_price_adult;
    const fallback = def || s.default_price || 0;
    if (fallback) setPrice(String(fallback));
  }, [styleId, customerType, styles]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!priceNum || priceNum < minPrice) {
      toast.error(`Min price for ${customerType} is ₦${minPrice}`);
      return;
    }
    if (!user) return;
    if (!priceNum || priceNum < minPrice) {
      toast.error(`Min price for ${customerType} is ₦${minPrice}`);
      return;
    }
    setSubmitting(true);

    const clientUuid = crypto.randomUUID();
    const payload: any = {
      client_uuid: clientUuid,
      service_id: serviceId,
      staff_id: staffId || user.userId,
      recorded_by: user.userId,
      customer_type: customerType,
      price: priceNum,
      paid: paid === "paid",
      payment_method: paid === "paid" ? paymentMethod : null,
      pending_remark: paid === "pending" ? remark : null,
      style_id: styleId || null,
      commission,
    };
    if (backdate && (user.role === "admin" || user.role === "management")) {
      payload.created_at = backdate.toISOString();
    }

    if (!online || user.offline || !supabase) {
      queuePush({
        id: clientUuid,
        kind: "insert_record",
        payload,
        recordTools: toolIds,
        createdAt: Date.now(),
      });
      toast.success("Saved offline — will sync when online");
      router.navigate({
        to: "/service/$serviceId/records",
        params: { serviceId },
      });
      return;
    }

    const { data, error } = await supabase
      .from("records")
      .insert(payload)
      .select("id")
      .single();
    if (error) {
      // Fall back to queue
      queuePush({
        id: clientUuid,
        kind: "insert_record",
        payload,
        recordTools: toolIds,
        createdAt: Date.now(),
      });
      toast.warning("Connection issue — saved to queue");
    } else {
      if (toolIds.length && data?.id) {
        await supabase
          .from("record_tools")
          .insert(toolIds.map((tid) => ({ record_id: data.id, tool_id: tid })));
      }
      toast.success("Record submitted");
      flushQueue();
    }
    setSubmitting(false);
    router.navigate({
      to: "/service/$serviceId/records",
      params: { serviceId },
    });
  }

  return (
    <AppShell title="Add record" back={`/service/${serviceId}`}>
      <form
        onSubmit={handleSubmit}
        className={`space-y-4 transition-transform duration-300 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
        }`}
      >
        <Card className="p-4 space-y-4">
          <div className="space-y-1.5">
            <Label>Staff</Label>
            <Select value={staffId} onValueChange={setStaffId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose staff" />
              </SelectTrigger>
              <SelectContent>
                {staffList.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.display_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Customer type</Label>
            <div className="grid grid-cols-3 gap-2">
              {(["child", "juvenile", "adult"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCustomerType(t)}
                  className={`rounded-lg border px-3 py-2 text-sm capitalize ${
                    customerType === t
                      ? "bg-primary text-primary-foreground border-primary"
                      : "hover:bg-accent"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Min: ₦{minPrice}</p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="price">Price charged (₦)</Label>
            <Input
              id="price"
              type="number"
              min={minPrice}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
            {priceNum > 0 && (
              <p className="text-xs text-emerald-600">
                Commission: ₦{commission.toLocaleString()}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Payment status</Label>
            <RadioGroup value={paid} onValueChange={(v) => setPaid(v as any)}>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="paid" id="paid" />
                <Label htmlFor="paid" className="font-normal">
                  Paid
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="pending" id="pending" />
                <Label htmlFor="pending" className="font-normal">
                  Pending
                </Label>
              </div>
            </RadioGroup>
          </div>

          {paid === "paid" ? (
            <div className="space-y-1.5">
              <Label>Payment method</Label>
              <RadioGroup
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as any)}
                className="flex gap-4"
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="cash" id="cash" />
                  <Label htmlFor="cash" className="font-normal">
                    Cash
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="transfer" id="transfer" />
                  <Label htmlFor="transfer" className="font-normal">
                    Transfer
                  </Label>
                </div>
              </RadioGroup>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="remark">Customer remark (for tracking)</Label>
              <Textarea
                id="remark"
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder="e.g. tall guy in blue cap, said he'll pay tomorrow"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Style</Label>
            <Select value={styleId} onValueChange={setStyleId}>
              <SelectTrigger>
                <SelectValue placeholder="Choose style (optional)" />
              </SelectTrigger>
              <SelectContent>
                {filteredStyles.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Tools used</Label>
            {tools.length === 0 && (
              <p className="text-xs text-muted-foreground">No tools added yet.</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {tools.map((t) => (
                <label
                  key={t.id}
                  className="flex items-center gap-2 rounded-lg border p-2 cursor-pointer hover:bg-accent text-sm"
                >
                  <Checkbox
                    checked={toolIds.includes(t.id)}
                    onCheckedChange={(c) =>
                      setToolIds((prev) =>
                        c ? [...prev, t.id] : prev.filter((id) => id !== t.id),
                      )
                    }
                  />
                  {t.name}
                </label>
              ))}
            </div>
          </div>

          {(user?.role === "admin" || user?.role === "management") && (
            <div className="space-y-1.5">
              <Label>Backdate (optional)</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full justify-start font-normal"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {backdate ? format(backdate, "PPP") : "Today"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={backdate}
                    onSelect={setBackdate}
                    disabled={(d) => d > new Date()}
                  />
                </PopoverContent>
              </Popover>
              {backdate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setBackdate(undefined)}
                >
                  Clear (use today)
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Use this to import old book records.
              </p>
            </div>
          )}
        </Card>

        <Button type="submit" disabled={submitting} className="w-full">
          {submitting ? "Submitting…" : "Submit record"}
        </Button>
      </form>
    </AppShell>
  );
}
