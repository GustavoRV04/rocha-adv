"use client";

import { useMemo, useState } from "react";
import { Mail, MessageCircle, Phone, UserRound } from "lucide-react";
import {
  consultationStatuses,
  type ConsultationStatus,
} from "@/lib/consultation-status";

export type ConsultationItem = {
  id: string;
  nome_completo: string;
  email: string;
  telefone: string;
  area_interesse: string;
  resumo: string;
  status: string;
  created_at: string;
};

const filters = ["Todas", ...consultationStatuses] as const;
type ConsultationFilter = (typeof filters)[number];

function formatCreatedAt(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
}

function phoneHref(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits ? `tel:${digits}` : undefined;
}

function whatsappHref(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : undefined;
}

export function ConsultationInbox({
  initialItems,
}: {
  initialItems: ConsultationItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [filter, setFilter] = useState<ConsultationFilter>("Todas");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const visibleItems = useMemo(
    () =>
      filter === "Todas"
        ? items
        : items.filter((item) => item.status === filter),
    [filter, items],
  );

  async function updateStatus(id: string, status: ConsultationStatus) {
    setSavingId(id);
    setErrorMessage("");

    try {
      const response = await fetch("/api/admin/consultations/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });

      if (!response.ok) {
        const result = (await response.json()) as { error?: string };
        throw new Error(result.error ?? "Não foi possível atualizar o status.");
      }

      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, status } : item,
        ),
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o status. Tente novamente.",
      );
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <header>
        <span className="eyebrow">Atendimento inicial</span>
        <h1 className="mt-2 font-heading text-4xl text-[#0E223D]">
          Solicitações de consulta
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[#526071]">
          Pedidos enviados pelo formulário público. Uma solicitação não
          representa consulta confirmada nem contratação.
        </p>
      </header>

      <section className="border border-[#0E223D]/8 bg-white p-5 shadow-sm lg:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#0E223D]/10 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-heading text-2xl text-[#0E223D]">
              Caixa de entrada
            </h2>
            <p className="mt-1 text-sm text-[#526071]">
              {items.length} solicitação(ões) registrada(s)
            </p>
          </div>
          <label className="flex items-center gap-3 text-sm text-[#526071]">
            Filtrar
            <select
              value={filter}
              onChange={(event) =>
                setFilter(event.target.value as ConsultationFilter)
              }
              className="border border-[#0E223D]/15 bg-[#F4F6FA] px-3 py-2 text-sm text-[#0E223D] outline-none focus:border-[#C5A265]"
            >
              {filters.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorMessage}
          </p>
        )}

        {visibleItems.length === 0 ? (
          <div className="py-16 text-center">
            <UserRound size={30} className="mx-auto text-[#C5A265]" />
            <h3 className="mt-4 font-heading text-2xl text-[#0E223D]">
              {items.length === 0
                ? "Nenhuma solicitação recebida"
                : "Nenhuma solicitação neste status"}
            </h3>
            <p className="mt-2 text-sm text-[#526071]">
              {items.length === 0
                ? "Quando alguém preencher o formulário do site, o pedido aparecerá aqui."
                : "Escolha outro filtro para ver as solicitações."}
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            {visibleItems.map((item) => (
              <article
                key={item.id}
                className="border border-[#0E223D]/10 bg-[#FBFBF9] p-5"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-[#0E223D]/10 pb-4 sm:flex-row sm:items-start">
                  <div>
                    <span className="eyebrow">{item.area_interesse}</span>
                    <h3 className="mt-2 font-heading text-2xl text-[#0E223D]">
                      {item.nome_completo}
                    </h3>
                    <p className="mt-1 text-xs text-[#748096]">
                      Recebida em {formatCreatedAt(item.created_at)}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#526071]">
                    Status
                    <select
                      value={item.status}
                      disabled={savingId === item.id}
                      onChange={(event) =>
                        updateStatus(
                          item.id,
                          event.target.value as ConsultationStatus,
                        )
                      }
                      className="border border-[#0E223D]/15 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-[#0E223D] outline-none focus:border-[#C5A265] disabled:opacity-60"
                    >
                      {consultationStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3 text-sm">
                  <a
                    href={`mailto:${item.email}`}
                    className="inline-flex items-center gap-2 text-[#765A24] hover:underline"
                  >
                    <Mail size={15} /> {item.email}
                  </a>
                  <a
                    href={phoneHref(item.telefone)}
                    className="inline-flex items-center gap-2 text-[#765A24] hover:underline"
                  >
                    <Phone size={15} /> {item.telefone}
                  </a>
                  <a
                    href={whatsappHref(item.telefone)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-[#765A24] hover:underline"
                  >
                    <MessageCircle size={15} /> Abrir WhatsApp
                  </a>
                </div>

                <div className="mt-5 border-l-2 border-[#C5A265] bg-white p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#526071]">
                    Resumo informado
                  </h4>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[#26364A]">
                    {item.resumo}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
