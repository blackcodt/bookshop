import { useEffect, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useAuth } from "@/hooks/useAuth";
import { useOnline } from "@/hooks/useOnline";
import { useBranding } from "@/hooks/useBranding";
import { flushQueue } from "@/lib/sync";
import { queueGetAll } from "@/lib/offline-cache";
import { Button } from "@/components/ui/button";
import { LogOut, Wifi, WifiOff, CloudUpload } from "lucide-react";

export function AppShell({
  children,
  title,
  back,
}: {
  children: React.ReactNode;
  title?: string;
  back?: string;
}) {
  const { user, signOut } = useAuth();
  const online = useOnline();
  const { branding } = useBranding();
  const router = useRouter();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const tick = () => setPending(queueGetAll().length);
    tick();
    const i = setInterval(tick, 2000);
    return () => clearInterval(i);
  }, []);

  useEffect(() => {
    if (online && pending > 0) {
      flushQueue().then(() => setPending(queueGetAll().length));
    }
  }, [online, pending]);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b sticky top-0 bg-background/95 backdrop-blur z-20">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center gap-3">
          {back ? (
            <Link
              to={back}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Back
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              {branding.app_icon_url ? (
                <img
                  src={branding.app_icon_url}
                  alt={branding.app_name}
                  className="h-8 w-8 rounded-md object-cover"
                />
              ) : (
                <div className="h-8 w-8 rounded-md bg-primary text-primary-foreground grid place-items-center font-bold">
                  {branding.app_name.charAt(0)}
                </div>
              )}
              <span className="font-semibold">{branding.app_name}</span>
            </div>
          )}
          <div className="flex-1 text-center font-medium">{title}</div>
          <div className="flex items-center gap-2">
            {pending > 0 && (
              <span
                className="inline-flex items-center gap-1 text-xs text-amber-600"
                title={`${pending} pending sync`}
              >
                <CloudUpload className="h-4 w-4" />
                {pending}
              </span>
            )}
            {online ? (
              <Wifi className="h-4 w-4 text-emerald-600" />
            ) : (
              <WifiOff className="h-4 w-4 text-muted-foreground" />
            )}
            {user && (
              <Button
                size="icon"
                variant="ghost"
                onClick={async () => {
                  await signOut();
                  router.navigate({ to: "/auth" });
                }}
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-4">{children}</main>
    </div>
  );
}
