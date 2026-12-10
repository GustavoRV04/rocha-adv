import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/admin-auth";
import { sendConsultationNotification } from "@/lib/consultation-notifications";
import { query } from "@/lib/db";

const rateLimit = {
  maxRequests: 5,
  windowMilliseconds: 15 * 60 * 1000,
} as const;

const consultationAreas = new Set([
  "Direito Civil & Contratos",
  "Família & Sucessões",
  "Empresarial & Societário",
  "Direito Imobiliário",
  "Outra necessidade",
]);

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function getClientAddress(request: Request) {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedIp = request.headers
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();

  if (forwardedIp) {
    return forwardedIp;
  }

  return process.env.NODE_ENV === "production" ? null : "local-development";
}

function hashClientAddress(address: string) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error(
      "AUTH_SECRET deve conter pelo menos 32 bytes para limitar envios do formulário.",
    );
  }

  return createHmac("sha256", secret)
    .update("consultation-rate-limit:v1:")
    .update(address)
    .digest("hex");
}

async function consumeRateLimit(address: string) {
  const clientKeyHash = hashClientAddress(address);
  const result = await query<{
    request_count: number;
    window_started_at: Date;
  }>(
    `INSERT INTO consultation_rate_limits
       (client_key_hash, window_started_at, request_count)
     VALUES ($1, NOW(), 1)
     ON CONFLICT (client_key_hash) DO UPDATE
     SET window_started_at = CASE
           WHEN consultation_rate_limits.window_started_at <= NOW() - INTERVAL '15 minutes'
             THEN NOW()
           ELSE consultation_rate_limits.window_started_at
         END,
         request_count = CASE
           WHEN consultation_rate_limits.window_started_at <= NOW() - INTERVAL '15 minutes'
             THEN 1
           ELSE LEAST(consultation_rate_limits.request_count + 1, 6)
         END
     RETURNING request_count, window_started_at`,
    [clientKeyHash],
  );

  const bucket = result.rows[0];
  if (!bucket) {
    throw new Error("O limite de solicitações não retornou o contador atualizado.");
  }

  if (Math.random() < 0.01) {
    try {
      await query(
        `DELETE FROM consultation_rate_limits
         WHERE window_started_at < NOW() - INTERVAL '1 day'`,
      );
    } catch (error) {
      console.error("Falha ao remover contadores de solicitações expirados:", error);
    }
  }

  if (bucket.request_count <= rateLimit.maxRequests) {
    return null;
  }

  const windowStartedAt = new Date(bucket.window_started_at).getTime();
  return Math.max(
    1,
    Math.ceil(
      (windowStartedAt + rateLimit.windowMilliseconds - Date.now()) / 1000,
    ),
  );
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Origem da solicitação inválida." },
      { status: 403 },
    );
  }

  const clientAddress = getClientAddress(request);
  if (!clientAddress) {
    return NextResponse.json(
      { error: "Não foi possível validar a origem da solicitação." },
      { status: 503 },
    );
  }

  if (Number(request.headers.get("content-length") ?? 0) > 8_192) {
    return NextResponse.json(
      { error: "Solicitação muito grande." },
      { status: 413 },
    );
  }

  try {
    const retryAfterSeconds = await consumeRateLimit(clientAddress);
    if (retryAfterSeconds !== null) {
      const minutes = Math.ceil(retryAfterSeconds / 60);
      return NextResponse.json(
        {
          error: `Limite de envios atingido. Aguarde ${minutes} ${
            minutes === 1 ? "minuto" : "minutos"
          } antes de tentar novamente.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfterSeconds) },
        },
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
    const name = isString(values.name) ? values.name.trim() : "";
    const email = isString(values.email) ? values.email.trim().toLowerCase() : "";
    const phone = isString(values.phone) ? values.phone.trim() : "";
    const area = isString(values.area) ? values.area.trim() : "";
    const summary = isString(values.summary) ? values.summary.trim() : "";

    if (
      !name ||
      name.length > 160 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      !phone ||
      phone.length > 40 ||
      !consultationAreas.has(area) ||
      !summary ||
      summary.length > 2_000
    ) {
      return NextResponse.json(
        { error: "Confira os dados preenchidos e tente novamente." },
        { status: 400 },
      );
    }

    const result = await query<{ id: string }>(
      `INSERT INTO solicitacoes_consulta
        (nome_completo, email, telefone, area_interesse, resumo)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [name, email, phone, area, summary],
    );

    const savedRequest = result.rows[0];
    if (!savedRequest) {
      throw new Error("A solicitação não retornou o identificador salvo.");
    }

    await sendConsultationNotification(savedRequest.id);

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("Falha ao registrar solicitação de consulta:", error);

    return NextResponse.json(
      { error: "Não foi possível registrar a solicitação. Tente novamente." },
      { status: 500 },
    );
  }
}
