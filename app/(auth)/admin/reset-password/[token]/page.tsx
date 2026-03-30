import { AdminResetPasswordForm } from "@/src/ui/admin/admin-reset-password-form";

export default async function AdminResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  return <AdminResetPasswordForm token={token} />;
}
