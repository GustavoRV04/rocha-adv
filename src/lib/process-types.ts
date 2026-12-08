export type ClientOption = {
  id: string;
  nome_completo: string;
};

export type ProcessStatusEntry = {
  id: string;
  status_anterior: string | null;
  status_novo: string;
  alterado_por: string;
  alterado_em: string;
};

export type ProcessItem = {
  id: string;
  cliente_id: string | null;
  cliente_nome: string | null;
  numero_processo: string;
  tribunal: string | null;
  vara_comarca: string | null;
  status: string;
  historico_status: ProcessStatusEntry[];
};
