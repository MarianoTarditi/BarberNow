import { redirect } from "next/navigation";

import { getOptionalAdminPageSession } from "@/src/infrastructure/http/admin-guard";
import { env } from "@/src/lib/env";
import { AdminLoginForm } from "@/src/ui/admin/admin-login-form";

export default async function AdminLoginPage() {
  const currentSession = await getOptionalAdminPageSession();

  if (currentSession) {
    redirect("/admin");
  }

  return <AdminLoginForm defaultEmail={env.adminEmail} />;
}
