import type { ReactNode } from "react";

import { requireAdminPageAccess } from "@/src/infrastructure/http/admin-guard";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminPageAccess();
  return children;
}
