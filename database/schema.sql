CREATE TABLE IF NOT EXISTS clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_completo TEXT NOT NULL,
  cpf_cnpj TEXT,
  telefone TEXT,
  email TEXT,
  endereco TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS compromissos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  data_hora_inicio TIMESTAMPTZ,
  local_audiencia TEXT,
  observacoes TEXT,
  status TEXT NOT NULL DEFAULT 'Pendente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS processos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cliente_id UUID REFERENCES clientes(id) ON DELETE SET NULL,
  numero_processo TEXT NOT NULL,
  tribunal TEXT,
  vara_comarca TEXT,
  status TEXT NOT NULL DEFAULT 'Em andamento',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS historico_status_processos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  processo_id UUID NOT NULL REFERENCES processos(id) ON DELETE RESTRICT,
  status_anterior TEXT,
  status_novo TEXT NOT NULL,
  alterado_por TEXT NOT NULL,
  alterado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO historico_status_processos
  (processo_id, status_anterior, status_novo, alterado_por)
SELECT p.id, NULL, COALESCE(NULLIF(p.status, ''), 'Em andamento'), 'Migração inicial'
FROM processos p
WHERE NOT EXISTS (
  SELECT 1
  FROM historico_status_processos h
  WHERE h.processo_id = p.id
);

CREATE TABLE IF NOT EXISTS solicitacoes_consulta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome_completo TEXT NOT NULL CHECK (char_length(nome_completo) <= 160),
  email TEXT NOT NULL CHECK (char_length(email) <= 254),
  telefone TEXT NOT NULL CHECK (char_length(telefone) <= 40),
  area_interesse TEXT NOT NULL,
  resumo TEXT NOT NULL CHECK (char_length(resumo) <= 2000),
  status TEXT NOT NULL DEFAULT 'Nova',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS consultation_rate_limits (
  client_key_hash TEXT PRIMARY KEY CHECK (char_length(client_key_hash) = 64),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_count SMALLINT NOT NULL CHECK (request_count BETWEEN 1 AND 6)
);

CREATE INDEX IF NOT EXISTS compromissos_data_hora_inicio_idx
  ON compromissos (data_hora_inicio);

CREATE INDEX IF NOT EXISTS consultation_rate_limits_window_started_at_idx
  ON consultation_rate_limits (window_started_at);

CREATE INDEX IF NOT EXISTS solicitacoes_consulta_created_at_idx
  ON solicitacoes_consulta (created_at DESC);

CREATE INDEX IF NOT EXISTS clientes_created_at_idx
  ON clientes (created_at DESC);

CREATE INDEX IF NOT EXISTS processos_created_at_idx
  ON processos (created_at DESC);

CREATE INDEX IF NOT EXISTS historico_status_processos_processo_data_idx
  ON historico_status_processos (processo_id, alterado_em DESC);
