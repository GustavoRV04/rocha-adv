"use client";

import { useMemo, useState } from "react";
import { FileText, Pencil, Search, X } from "lucide-react";
import { CreateRecordButton } from "@/components/admin/CreateRecordButton";
import { CreateRecordModal } from "@/components/admin/CreateRecordModal";
import type { ClientOption, ProcessItem } from "@/lib/process-types";

function formatHistoryDate(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
}

export function ProcessManagement({
  initialProcesses,
  clients,
}: {
  initialProcesses: ProcessItem[];
  clients: ClientOption[];
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [editingProcess, setEditingProcess] = useState<ProcessItem | null>(null);

  const statuses = useMemo(
    () =>
      Array.from(
        new Set(
          initialProcesses.map((process) => process.status || "Em andamento"),
        ),
      ).sort((left, right) => left.localeCompare(right, "pt-BR")),
    [initialProcesses],
  );

  const visibleProcesses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("pt-BR");

    return initialProcesses.filter((process) => {
      const matchesSearch =
        !normalizedSearch ||
        [
          process.numero_processo,
          process.cliente_nome ?? "",
          process.tribunal ?? "",
          process.vara_comarca ?? "",
          process.status,
        ].some((value) =>
          value.toLocaleLowerCase("pt-BR").includes(normalizedSearch),
        );
      const matchesStatus =
        statusFilter === "Todos" || process.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [initialProcesses, search, statusFilter]);

  return (
    <>
      <div className="flex flex-col gap-3 border border-[#0E223D]/10 bg-white p-4 shadow-sm md:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Pesquisar processos</span>
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#748096]"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar por número, cliente, tribunal ou status"
            className="w-full border border-[#0E223D]/10 bg-[#F4F6FA] py-3 pl-10 pr-10 text-sm outline-none focus:border-[#C5A265]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpar pesquisa"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#748096] hover:text-[#0E223D]"
            >
              <X size={16} />
            </button>
          )}
        </label>
        <label className="flex items-center gap-2 text-sm text-[#526071]">
          <span className="sr-only">Filtrar por status</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="w-full border border-[#0E223D]/10 bg-[#F4F6FA] px-3 py-3 text-sm text-[#0E223D] outline-none focus:border-[#C5A265] md:w-auto"
          >
            <option value="Todos">Todos os status</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <CreateRecordButton
          type="processo"
          label="Novo processo"
          clients={clients}
        />
      </div>

      <p className="text-sm text-[#526071]" aria-live="polite">
        {visibleProcesses.length} de {initialProcesses.length} processo(s)
      </p>

      {visibleProcesses.length === 0 ? (
        <div className="border border-dashed border-[#0E223D]/20 bg-white p-12 text-center">
          <FileText size={32} className="mx-auto text-[#C5A265]" />
          <h2 className="mt-4 font-heading text-2xl text-[#0E223D]">
            {initialProcesses.length === 0
              ? "Nenhum processo cadastrado"
              : "Nenhum processo encontrado"}
          </h2>
          <p className="mt-2 text-sm text-[#526071]">
            {initialProcesses.length === 0
              ? "Cadastre um processo para começar a organizar os casos."
              : "Tente outro termo ou remova o filtro de status."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleProcesses.map((process) => (
            <article
              key={process.id}
              className="border border-[#0E223D]/8 bg-white p-6 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <span className="eyebrow">Processo</span>
                  <h2 className="mt-2 break-all font-heading text-xl text-[#0E223D]">
                    {process.numero_processo}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingProcess(process)}
                  className="inline-flex shrink-0 items-center gap-2 border border-[#0E223D]/15 px-3 py-2 text-xs font-bold text-[#0E223D] hover:border-[#C5A265] hover:bg-[#FFFDF7]"
                >
                  <Pencil size={14} /> Editar
                </button>
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#748096]">
                    Cliente
                  </dt>
                  <dd className="mt-1 text-[#26364A]">
                    {process.cliente_nome ?? "Não vinculado"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#748096]">
                    Status
                  </dt>
                  <dd className="mt-1 text-[#26364A]">
                    {process.status || "Em andamento"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#748096]">
                    Tribunal
                  </dt>
                  <dd className="mt-1 text-[#26364A]">
                    {process.tribunal || "Não informado"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wider text-[#748096]">
                    Vara / Comarca
                  </dt>
                  <dd className="mt-1 text-[#26364A]">
                    {process.vara_comarca || "Não informada"}
                  </dd>
                </div>
              </dl>

              <details className="mt-5 border-t border-[#0E223D]/10 pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-[#765A24]">
                  Histórico de status ({process.historico_status.length})
                </summary>
                {process.historico_status.length > 0 ? (
                  <ol className="mt-4 space-y-3 border-l border-[#C5A265] pl-4">
                    {process.historico_status.map((entry) => (
                      <li key={entry.id} className="text-sm">
                        <p className="font-medium text-[#26364A]">
                          {entry.status_anterior
                            ? `${entry.status_anterior} → ${entry.status_novo}`
                            : `Status inicial: ${entry.status_novo}`}
                        </p>
                        <p className="mt-1 text-xs text-[#748096]">
                          {formatHistoryDate(entry.alterado_em)} ·{" "}
                          {entry.alterado_por}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-[#748096]">
                    Nenhuma alteração de status registrada.
                  </p>
                )}
              </details>
            </article>
          ))}
        </div>
      )}

      {editingProcess && (
        <CreateRecordModal
          key={editingProcess.id}
          type="processo"
          clients={clients}
          recordId={editingProcess.id}
          initialValues={{
            cliente_id: editingProcess.cliente_id ?? "",
            numero_processo: editingProcess.numero_processo,
            tribunal: editingProcess.tribunal ?? "",
            vara_comarca: editingProcess.vara_comarca ?? "",
            status: editingProcess.status || "Em andamento",
          }}
          onClose={() => setEditingProcess(null)}
        />
      )}
    </>
  );
}
