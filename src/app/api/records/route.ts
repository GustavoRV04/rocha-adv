import { NextResponse } from "next/server";
import { isSameOriginRequest, readAdminSession } from "@/lib/admin-auth";
import { query } from "@/lib/db";

const schemaByType = {
  cliente: {
    table: "clientes",
    allowedFields: ["nome_completo", "cpf_cnpj", "telefone", "email", "endereco"],
  },
  compromisso: {
    table: "compromissos",
    allowedFields: ["titulo", "data_hora_inicio", "local_audiencia", "observacoes"],
  },
  processo: {
    table: "processos",
    allowedFields: [
      "cliente_id",
      "numero_processo",
      "tribunal",
      "vara_comarca",
      "status",
    ],
  },
} as const;

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Origem da solicitação inválida." },
      { status: 403 },
    );
  }

  try {
    const sessionEmail = await readAdminSession();

    if (!sessionEmail) {
      return NextResponse.json(
        { error: "Sessão expirada ou inválida." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      type?: keyof typeof schemaByType;
      values?: Record<string, string>;
    };

    const type = body.type;
    const values = body.values ?? {};

    if (!type || !Object.hasOwn(schemaByType, type)) {
      return NextResponse.json(
        { error: "Tipo de registro inválido." },
        { status: 400 },
      );
    }

    const config = schemaByType[type];
    const normalizedValues = { ...values };

    if (type === "compromisso") {
      const dateValue = normalizedValues.data;
      const timeValue = normalizedValues.hora;
      if (dateValue && timeValue) {
        const isoDate = new Date(`${dateValue}T${timeValue}:00`);
        if (!Number.isNaN(isoDate.getTime())) {
          normalizedValues.data_hora_inicio = new Date(isoDate).toISOString();
        }
      }
      delete normalizedValues.data;
      delete normalizedValues.hora;
    }

    if (type === "processo") {
      if (normalizedValues.numero && !normalizedValues.numero_processo) {
        normalizedValues.numero_processo = normalizedValues.numero;
      }
      delete normalizedValues.numero;
    }

    const cleaned = Object.fromEntries(
      Object.entries(normalizedValues)
        .filter(([key]) => config.allowedFields.some((field) => field === key))
        .map(([key, value]) => [key, String(value).trim()])
        .filter(([, value]) => value !== ""),
    );

    if (type === "cliente" && !cleaned.nome_completo) {
      return NextResponse.json(
        { error: "Nome completo é obrigatório." },
        { status: 400 },
      );
    }

    if (type === "compromisso" && !cleaned.titulo) {
      return NextResponse.json(
        { error: "Título do compromisso é obrigatório." },
        { status: 400 },
      );
    }

    if (type === "processo" && !cleaned.numero_processo) {
      return NextResponse.json(
        { error: "Número do processo é obrigatório." },
        { status: 400 },
      );
    }

    const fields = Object.keys(cleaned);
    const placeholders = fields.map((_, index) => `$${index + 1}`).join(", ");
    const valuesList = Object.values(cleaned);

    if (type === "processo") {
      await query(
        `WITH inserted AS (
           INSERT INTO processos (${fields.join(", ")})
           VALUES (${placeholders})
           RETURNING id, status
         )
         INSERT INTO historico_status_processos
           (processo_id, status_anterior, status_novo, alterado_por)
         SELECT id, NULL, status, $${valuesList.length + 1}
         FROM inserted`,
        [...valuesList, sessionEmail],
      );
    } else {
      await query(
        `INSERT INTO ${config.table} (${fields.join(", ")}) VALUES (${placeholders})`,
        valuesList,
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Falha ao criar registro administrativo:", error);

    return NextResponse.json(
      { error: "Não foi possível salvar o registro." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Origem da solicitação inválida." },
      { status: 403 },
    );
  }

  if (Number(request.headers.get("content-length") ?? 0) > 8_192) {
    return NextResponse.json(
      { error: "Solicitação muito grande." },
      { status: 413 },
    );
  }

  try {
    const sessionEmail = await readAdminSession();
    if (!sessionEmail) {
      return NextResponse.json(
        { error: "Sessão expirada ou inválida." },
        { status: 401 },
      );
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Dados do processo inválidos." },
        { status: 400 },
      );
    }

    const requestBody = body as Record<string, unknown>;
    const id = requestBody.id;
    const values = requestBody.values;

    if (
      requestBody.type !== "processo" ||
      typeof id !== "string" ||
      !uuidPattern.test(id)
    ) {
      return NextResponse.json(
        { error: "Processo inválido." },
        { status: 400 },
      );
    }

    if (!values || typeof values !== "object" || Array.isArray(values)) {
      return NextResponse.json(
        { error: "Dados do processo inválidos." },
        { status: 400 },
      );
    }

    const processValues = values as Record<string, unknown>;
    const number = processValues.numero_processo;
    const status = processValues.status;
    const tribunal = processValues.tribunal;
    const varaComarca = processValues.vara_comarca;
    const clientId = processValues.cliente_id;

    if (
      typeof number !== "string" ||
      !number.trim() ||
      number.trim().length > 100 ||
      typeof status !== "string" ||
      !status.trim() ||
      status.trim().length > 80 ||
      (tribunal !== null &&
        (typeof tribunal !== "string" || tribunal.trim().length > 120)) ||
      (varaComarca !== null &&
        (typeof varaComarca !== "string" ||
          varaComarca.trim().length > 160)) ||
      (clientId !== null &&
        (typeof clientId !== "string" || !uuidPattern.test(clientId)))
    ) {
      return NextResponse.json(
        { error: "Confira o número, o status e os demais dados do processo." },
        { status: 400 },
      );
    }

    if (clientId) {
      const clientResult = await query<{ id: string }>(
        "SELECT id FROM clientes WHERE id = $1",
        [clientId],
      );
      if (clientResult.rowCount === 0) {
        return NextResponse.json(
          { error: "O cliente selecionado não foi encontrado." },
          { status: 400 },
        );
      }
    }

    const result = await query<{ id: string }>(
      `WITH previous AS MATERIALIZED (
         SELECT id, status
         FROM processos
         WHERE id = $1
         FOR UPDATE
       ),
       updated AS (
         UPDATE processos AS process
         SET cliente_id = $2,
             numero_processo = $3,
             tribunal = $4,
             vara_comarca = $5,
             status = $6
         FROM previous
         WHERE process.id = previous.id
         RETURNING process.id
       ),
       history AS (
         INSERT INTO historico_status_processos
           (processo_id, status_anterior, status_novo, alterado_por)
         SELECT updated.id, previous.status, $6, $7
         FROM updated
         JOIN previous USING (id)
         WHERE previous.status IS DISTINCT FROM $6
         RETURNING id
       )
       SELECT id FROM updated`,
      [
        id,
        clientId || null,
        number.trim(),
        typeof tribunal === "string" ? tribunal.trim() || null : null,
        typeof varaComarca === "string"
          ? varaComarca.trim() || null
          : null,
        status.trim(),
        sessionEmail,
      ],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Processo não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Falha ao atualizar processo:", error);

    return NextResponse.json(
      { error: "Não foi possível atualizar o processo." },
      { status: 500 },
    );
  }
}
