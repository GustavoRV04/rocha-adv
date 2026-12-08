import { ProcessManagement } from "@/components/admin/ProcessManagement";
import type { ClientOption, ProcessItem } from "@/lib/process-types";
import { query } from "@/lib/db";

export default async function ProcessesPage() {
  const [processesResult, clientsResult] = await Promise.all([
    query<ProcessItem>(
      `SELECT p.id, p.cliente_id, c.nome_completo AS cliente_nome,
              p.numero_processo, p.tribunal, p.vara_comarca, p.status,
              COALESCE(
                json_agg(
                  json_build_object(
                    'id', h.id,
                    'status_anterior', h.status_anterior,
                    'status_novo', h.status_novo,
                    'alterado_por', h.alterado_por,
                    'alterado_em', h.alterado_em
                  ) ORDER BY h.alterado_em DESC
                ) FILTER (WHERE h.id IS NOT NULL),
                '[]'::json
              ) AS historico_status
       FROM processos p
       LEFT JOIN clientes c ON c.id = p.cliente_id
       LEFT JOIN historico_status_processos h ON h.processo_id = p.id
       GROUP BY p.id, c.nome_completo
       ORDER BY p.created_at DESC`,
    ),
    query<ClientOption>(
      "SELECT id, nome_completo FROM clientes ORDER BY nome_completo ASC",
    ),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="eyebrow">Processos e casos</span>
          <h1 className="mt-2 font-heading text-4xl text-[#0E223D]">
            Prontuário processual
          </h1>
          <p className="mt-3 text-sm text-[#526071]">
            Cadastros manuais de processos e casos, vinculados aos clientes do
            escritório.
          </p>
        </div>
      </div>
      <ProcessManagement
        initialProcesses={processesResult.rows}
        clients={clientsResult.rows}
      />
    </div>
  );
}
