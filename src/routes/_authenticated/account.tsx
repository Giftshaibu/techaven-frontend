import { Button } from "@/components/ui/button";
import { Outlet, createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Icon } from "@/components/Icon";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/account")({
  component: AccountLayout,
});

const tabs = [
  { to: "/account", label: "Details", icon: "user-circle-linear" },
  { to: "/account/orders", label: "Orders", icon: "clipboard-list-linear" },
  { to: "/account/saved", label: "Saved", icon: "heart-linear" },
] as const;

function AccountLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    try {
      await signOut();
      await queryClient.cancelQueries();
      queryClient.clear();
      navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Could not sign out. Check your connection and try again.");
    }
  }

  return (
    <section className="shell py-10 md:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight text-ink-800 md:text-4xl">Account</h1>
      <p className="mt-2 break-words text-sm text-muted-foreground [overflow-wrap:anywhere]">
        {[user?.name, user?.email].filter(Boolean).join(" \u00b7 ")}
      </p>

      <nav
        aria-label="Account navigation"
        className="mt-6 grid grid-cols-3 gap-1 border-b border-border"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.to}
            to={tab.to}
            activeOptions={{ exact: tab.to === "/account" }}
            activeProps={{ className: "border-brand-500 text-ink-800", "aria-current": "page" }}
            inactiveProps={{ className: "border-transparent text-muted-foreground" }}
            className="-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold hover:text-ink-800"
          >
            <Icon name={tab.icon} className="h-[18px] w-[18px]" />
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 border-b border-border pb-4">
        <Button
          variant="ghost"
          type="button"
          onClick={handleSignOut}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-muted-foreground hover:bg-stage"
        >
          <Icon name="logout-2-linear" className="h-4 w-4" />
          Sign out
        </Button>
      </div>
      <div className="mt-8">
        <Outlet />
      </div>
    </section>
  );
}
