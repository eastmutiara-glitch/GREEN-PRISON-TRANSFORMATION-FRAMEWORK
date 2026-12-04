import { signOutAction } from "@/app/sign-in/actions";
import { Button } from "@/components/ui/button";

const TEXT = {
  "no-role": {
    title: "Your account has no role yet",
    body: "You are signed in, but an admin has not given your account a role (officer, director or admin). Ask the GREENPRISON AI admin to set one.",
  },
  forbidden: {
    title: "Your role cannot open this page",
    body: "This page is for other roles. If you need it for your work, ask the GREENPRISON AI admin.",
  },
} as const;

export function AccessProblem({ reason, showSignOut = false }: { reason: keyof typeof TEXT; showSignOut?: boolean }) {
  const t = TEXT[reason];
  return (
    <div role="alert" className="rounded-xl border border-line bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">{t.title}</h1>
      <p className="mx-auto mt-2 max-w-prose text-muted">{t.body}</p>
      {showSignOut && (
        <form action={signOutAction} className="mt-4">
          <Button type="submit" variant="outline">
            Sign out
          </Button>
        </form>
      )}
    </div>
  );
}
