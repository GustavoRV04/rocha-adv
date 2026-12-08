import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { readAdminSession } from "@/lib/admin-auth";
import { query } from "@/lib/db";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionEmail = await readAdminSession();

  if (!sessionEmail) {
    redirect("/login");
  }

  const [commitments, consultations] = await Promise.all([
    query<{ count: number }>(
    "SELECT COUNT(*)::int AS count FROM compromissos",
    ),
    query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM solicitacoes_consulta WHERE status = 'Nova'",
    ),
  ]);

  return (
    <AdminShell
      commitmentsCount={commitments.rows[0]?.count ?? 0}
      newConsultationsCount={consultations.rows[0]?.count ?? 0}
    >
      {children}
    </AdminShell>
  );
}
