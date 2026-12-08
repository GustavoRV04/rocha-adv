const resendEndpoint = "https://api.resend.com/emails";

export async function sendConsultationNotification(requestId: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONSULTATION_FROM_EMAIL;
  const to = process.env.CONSULTATION_NOTIFICATION_EMAIL;

  const missing = [
    !apiKey && "RESEND_API_KEY",
    !from && "CONSULTATION_FROM_EMAIL",
    !to && "CONSULTATION_NOTIFICATION_EMAIL",
  ].filter((name): name is string => typeof name === "string");

  if (missing.length > 0) {
    console.error("Aviso por e-mail não configurado:", missing.join(", "));
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);

  try {
    const response = await fetch(resendEndpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `consultation-notification/${requestId}`,
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: "Nova solicitação de consulta",
        text: [
          "Uma nova solicitação de consulta foi registrada no site.",
          "Acesse o painel administrativo para revisar o pedido.",
          "Nenhum dado pessoal ou resumo do caso foi incluído neste aviso.",
        ].join("\n\n"),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.error("Falha ao enviar aviso por e-mail:", {
        status: response.status,
        requestId,
      });
    }
  } catch (error) {
    console.error("Falha ao enviar aviso por e-mail:", {
      reason: error instanceof Error ? error.name : "UnknownError",
      requestId,
    });
  } finally {
    clearTimeout(timeout);
  }
}
