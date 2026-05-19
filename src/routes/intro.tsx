import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { markFirstRunDone } from "@/lib/offline-cache";
import { Scissors, Users, ShieldCheck, ChevronRight } from "lucide-react";
import { useBranding } from "@/hooks/useBranding";

export const Route = createFileRoute("/intro")({
  component: Intro,
});

function Intro() {
  const [step, setStep] = useState(0);
  const router = useRouter();
  const { slides: customSlides, branding } = useBranding();

  const defaultSlides = [
    {
      title: `Welcome to ${branding.app_name} Records Book`,
      body: (
        <div className="grid grid-cols-2 gap-3 w-full max-w-md">
          {customSlides[0]?.image_url ? (
            <img
              src={customSlides[0].image_url}
              alt="Owner"
              className="aspect-square rounded-2xl object-cover col-span-2"
            />
          ) : (
            <>
              <div className="aspect-square rounded-2xl bg-muted grid place-items-center text-muted-foreground text-xs">
                Owner photo
              </div>
              <div className="aspect-square rounded-2xl bg-muted grid place-items-center text-muted-foreground text-xs">
                Shop photo
              </div>
            </>
          )}
        </div>
      ),
      caption: "Run by Nasir Shehu Hicut — track every cut, every naira.",
    },
    {
      title: "What you can do",
      body: customSlides[1]?.image_url ? (
        <img
          src={customSlides[1].image_url}
          alt="Features"
          className="rounded-2xl max-h-72 object-cover"
        />
      ) : (
        <ul className="space-y-3 text-left max-w-md w-full">
          <li className="flex gap-3 items-start">
            <Scissors className="h-5 w-5 mt-0.5 text-primary" />
            <span>Log every service with style, tools used, and payment status.</span>
          </li>
          <li className="flex gap-3 items-start">
            <ShieldCheck className="h-5 w-5 mt-0.5 text-primary" />
            <span>Automatic commission calculation per record.</span>
          </li>
          <li className="flex gap-3 items-start">
            <Users className="h-5 w-5 mt-0.5 text-primary" />
            <span>Works offline — syncs automatically when you're back online.</span>
          </li>
        </ul>
      ),
      caption: "Built for the shop, the way you actually work.",
    },
    {
      title: "Who can access",
      body: customSlides[2]?.image_url ? (
        <img
          src={customSlides[2].image_url}
          alt="Access"
          className="rounded-2xl max-h-72 object-cover"
        />
      ) : (
        <div className="space-y-3 w-full max-w-md text-left">
          <div className="rounded-xl border p-3">
            <div className="font-semibold">Admin</div>
            <div className="text-sm text-muted-foreground">
              Full control — create staff, manage tools/styles, view all accounts.
            </div>
          </div>
          <div className="rounded-xl border p-3">
            <div className="font-semibold">Management</div>
            <div className="text-sm text-muted-foreground">
              View shop totals, manage tools, add work records.
            </div>
          </div>
          <div className="rounded-xl border p-3">
            <div className="font-semibold">Staff</div>
            <div className="text-sm text-muted-foreground">
              See own commission and transactions; log work done.
            </div>
          </div>
        </div>
      ),
      caption: "Your admin will create your account.",
    },
  ];

  const slides = defaultSlides.map((d, i) => {
    const c = customSlides[i];
    return {
      title: c?.title || d.title,
      body: d.body,
      caption: c?.body || d.caption,
    };
  });

  const cur = slides[step];
  const last = step === slides.length - 1;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex-1 flex flex-col items-center justify-center px-6 text-center gap-6">
        <h1 className="text-2xl font-bold">{cur.title}</h1>
        {cur.body}
        <p className="text-sm text-muted-foreground max-w-md">{cur.caption}</p>
      </div>
      <div className="p-6 flex items-center gap-3 justify-between max-w-md w-full mx-auto">
        <div className="flex gap-1.5">
          {slides.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
              }`}
            />
          ))}
        </div>
        <Button
          onClick={() => {
            if (last) {
              markFirstRunDone();
              router.navigate({ to: "/auth" });
            } else {
              setStep((s) => s + 1);
            }
          }}
        >
          {last ? "Get started" : "Next"}
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
