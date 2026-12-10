GRANT USAGE ON SCHEMA public TO rocha_app;

GRANT SELECT, INSERT
  ON TABLE clientes, compromissos, processos
  TO rocha_app;

GRANT UPDATE (cliente_id, numero_processo, tribunal, vara_comarca, status)
  ON TABLE processos
  TO rocha_app;

GRANT SELECT, INSERT
  ON TABLE historico_status_processos
  TO rocha_app;

GRANT SELECT, INSERT
  ON TABLE solicitacoes_consulta
  TO rocha_app;

GRANT UPDATE (status)
  ON TABLE solicitacoes_consulta
  TO rocha_app;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE consultation_rate_limits
  TO rocha_app;