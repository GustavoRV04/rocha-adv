export const consultationStatuses = [
  "Nova",
  "Em contato",
  "Consulta agendada",
  "Convertida em cliente",
  "Encerrada",
] as const;

export type ConsultationStatus = (typeof consultationStatuses)[number];

export function isConsultationStatus(
  value: unknown,
): value is ConsultationStatus {
  return (
    typeof value === "string" &&
    consultationStatuses.some((status) => status === value)
  );
}
