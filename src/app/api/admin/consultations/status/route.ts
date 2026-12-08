import { NextResponse } from "next/server";
import {
  isSameOriginRequest,
  readAdminSession,
} from "@/lib/admin-auth";
import { isConsultationStatus } from "@/lib/consultation-status";
import { query } from "@/lib/db";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Dados da solicitação inválidos." },
        { status: 400 },
      );
    }

    const values = body as Record<string, unknown>;
    const id = values.id;
    const status = values.status;

    if (typeof id !== "string" || !uuidPattern.test(id)) {
      return NextResponse.json(
        { error: "Identificador da solicitação inválido." },
        { status: 400 },
      );
    }

    if (!isConsultationStatus(status)) {
      return NextResponse.json(
        { error: "Status da solicitação inválido." },
        { status: 400 },
      );
    }

    const result = await query<{ id: string }>(
      `UPDATE solicitacoes_consulta
       SET status = $1
       WHERE id = $2
       RETURNING id`,
      [status, id],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Solicitação não encontrada." },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Falha ao atualizar status da solicitação:", error);

    return NextResponse.json(
      { error: "Não foi possível atualizar o status." },
      { status: 500 },
    );
  }
}
