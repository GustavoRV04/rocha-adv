import { query } from "@/lib/db";
import { ConsultationInbox, type ConsultationItem } from "@/components/admin/ConsultationInbox";

type ConsultationRow = {
  id: string;
  nome_completo: string;
  email: string;
  telefone: string;
  area_interesse: string;
  resumo: string;
  status: string;
  created_at: Date | string;
};

export default async function ConsultationsPage() {
  const { rows } = await query<ConsultationRow>(
    `SELECT id, nome_completo, email, telefone, area_interesse, resumo, status, created_at
     FROM solicitacoes_consulta
     ORDER BY created_at DESC`,
  );

  const items: ConsultationItem[] = rows.map((row) => ({
    ...row,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : row.created_at,
  }));

  return <ConsultationInbox initialItems={items} />;
}
