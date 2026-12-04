import { signOutAction } from "@/app/sign-in/actions";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { Button } from "@/components/ui/button";
import { getMessages } from "@/lib/i18n/server";

export async function AccessProblem({ reason, showSignOut = false }: { reason: "no-role" | "forbidden"; showSignOut?: boolean }) {
  const t = await getMessages();
  const text =
    reason === "no-role"
      ? { title: t.access.noRoleTitle, body: t.access.noRoleBody }
      : { title: t.access.forbiddenTitle, body: t.access.forbiddenBody };
  return (
    <div role="alert" className="rounded-xl border border-line bg-white p-8 text-center">
      {showSignOut && <LanguageSwitch tone="light" className="mb-4" />}
      <h1 className="font-display text-2xl font-bold text-navy">{text.title}</h1>
      <p className="mx-auto mt-2 max-w-prose text-muted">{text.body}</p>
      {showSignOut && (
        <form action={signOutAction} className="mt-4">
          <Button type="submit" variant="outline">
            {t.common.signOut}
          </Button>
        </form>
      )}
    </div>
  );
}
