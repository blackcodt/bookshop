import { createFileRoute, Link, Outlet, useParams, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { RoleGate } from "@/components/RoleGate";
import { useSupabaseClient } from "@/lib/supabase-browser";
import { Card } from "@/components/ui/card";
import { Plus, History } from "lucide-react";

export const Route = createFileRoute("/service/$serviceId")({
  component: () => (
    <RoleGate allow={["admin", "management", "staff"]}>
      <ServiceRoute />
    </RoleGate>
  ),
});

function ServiceRoute() {
  const { serviceId } = useParams({ from: "/service/$serviceId" });
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const serviceRoot = `/service/${serviceId}`;

  if (pathname !== serviceRoot) {
    return <Outlet />;
  }

  return <ServiceView />;
}

function ServiceView() {
  const { serviceId } = useParams({ from: "/service/$serviceId" });
  const supabase = useSupabaseClient();
  const [name, setName] = useState<string>("Service");
  useEffect(() => {
    if (!supabase) return;
    supabase
      .from("services")
      .select("name")
      .eq("id", serviceId)
      .maybeSingle()
      .then(({ data }) => data && setName(data.name));
  }, [serviceId, supabase]);

  return (
    <AppShell title={name} back="/dashboard">
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Choose an action</p>
        <div className="grid grid-cols-1 gap-3">
          <Link
            to="/service/$serviceId/add"
            params={{ serviceId }}
            className="block"
          >
            <Card className="p-5 flex items-center gap-4 hover:bg-accent transition">
              <div className="h-12 w-12 rounded-xl bg-primary text-primary-foreground grid place-items-center">
                <Plus className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold">Add record</p>
                <p className="text-sm text-muted-foreground">
                  Log a new service done.
                </p>
              </div>
            </Card>
          </Link>
          <Link
            to="/service/$serviceId/records"
            params={{ serviceId }}
            className="block"
          >
            <Card className="p-5 flex items-center gap-4 hover:bg-accent transition">
              <div className="h-12 w-12 rounded-xl bg-secondary text-secondary-foreground grid place-items-center">
                <History className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold">View your recent records</p>
                <p className="text-sm text-muted-foreground">
                  Filter by date, search, and review history.
                </p>
              </div>
            </Card>
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
