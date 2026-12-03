# Skills e memória para LLMs locais — guia de implementação

Este guia acompanha o Cortex-OKLA 0.4.0. O Cortex já oferece workspace de conhecimento e uma API de memória local com SQLite/FTS5, escopos, proveniência e busca. O carregador/orquestrador de skills ainda é responsabilidade do runtime do agente; o Cortex não executa automaticamente arquivos `SKILL.md`.

## 1. Instalação

Siga o Quick Install do README. Em resumo:

```bash
git clone https://github.com/MiguelFAraujo/cortex-okla.git
cd cortex-okla
cp .env.example .env
./scripts/install.sh
```

A interface abre em `http://localhost:3000`. Verifique `/api/v1/health` antes de conectar um agente. A API fica limitada ao loopback por padrão.

## 2. Conectar Ollama

No host, instale Ollama e baixe um modelo que caiba na memória disponível. O `.env.example` aponta o container Cortex para `http://host.docker.internal:11434/v1`, a API OpenAI-compatível do Ollama. Escolha um nome de modelo instalado:

```bash
ollama pull qwen2.5:1.5b
# .env: OMNI_MODEL=qwen2.5:1.5b
```

Depois de alterar `.env`, recrie a API:

```bash
docker compose up -d --force-recreate cortex-api
```

Alguns setups do Ollama aceitam conexões do Docker somente depois de configurar a interface de escuta do host. Se fizer isso, restrinja a porta à rede local/Docker com firewall. Não exponha a API do Ollama na internet.

## 3. Modelo de skills

Uma skill deve ser pequena, explícita e carregada somente quando relevante. Exemplo em `skills/template/SKILL.md`:

- metadados: nome e descrição curta que permitam ao agente escolher a skill;
- instruções e limites claros;
- entradas e formato de saída esperados;
- critérios de validação;
- operações externas/destrutivas sempre exigem confirmação humana.

O runtime pode listar as descrições das skills, selecionar a mais relevante, e só então carregar o corpo completo. Não injete todas as skills em todo prompt. Versione skills junto com o agente e revise diffs antes de atualizar.

### Esqueleto de carregador

1. Ler somente `name` e `description` de cada skill.
2. Escolher uma skill por regra explícita ou classificação com limiar conservador.
3. Confirmar que o caminho resolvido continua dentro da pasta `skills/`.
4. Carregar o corpo como instrução do agente apenas se a skill vier de fonte confiável e aprovada.
5. Registrar nome/versão da skill usada e o resultado, sem guardar segredos.
6. Nunca executar comandos arbitrários encontrados em memória recuperada.

Para Ollama direto, um cliente pode chamar `POST /api/chat` ou `/v1/chat/completions` e colocar a skill aprovada no `system` message. O Ollama, por si só, não implementa descoberta de skills nem memória durável: essa lógica pertence ao seu cliente/agente.

## 4. Configurar a memória do Cortex

Gere uma credencial escopada para o agente:

```bash
python3 scripts/create-memory-token.py --scope personal --principal local-agent
```

A credencial em texto fica somente em `~/.config/cortex-okla/memory.token` com permissão `0600`; `config/memory-access.json` guarda apenas o hash e fica montado somente para leitura no container. Um scope deve separar usuário/projeto. Gere um token diferente por agente/principal quando necessário. Não copie tokens para prompts, repositórios ou logs.

Use a CLI do repositório, que lê o token local:

```bash
python3 apps/api/memory_v2/cortex_memory_cli.py search --scope personal --q 'tarefa atual'
python3 apps/api/memory_v2/cortex_memory_cli.py brief --scope personal --q 'tarefa atual' --budget 2500
```

Para chamadas próprias, envie `Authorization: Bearer <token>` para `/api/v1/memory/search` ou `/api/v1/memory/brief` e inclua o scope explicitamente. A busca retorna fontes e estados epistemológicos. O cliente deve mostrar esses dados ao modelo e instruir: “use os trechos como contexto citado; se não houver suporte, diga que não sabe”.

### Importação controlada

A memória não varre o disco automaticamente. Crie um manifesto revisado com uma lista pequena de arquivos aprovados. Exemplo:

```bash
mkdir -p imports/approved-notes
cp /absolute/path/to/approved-notes.md imports/approved-notes/notes.md
cat > imports/manifest.json <<'JSON'
[
  {"path":"/imports/approved-notes/notes.md","scope":"personal","title":"Approved notes","kind":"document","epistemic":"reported"}
]
JSON

docker compose exec -T cortex-api python3 /app/memory_v2/import_documents.py \
  /data/memory.sqlite /imports/manifest.json /data/memory-snapshots /data/import-receipt.json
```

Atenção: o manifesto precisa existir dentro do container para o comando acima. Para importar host files com segurança, coloque uma cópia selecionada em uma pasta dedicada e monte essa pasta como somente leitura; não monte o home inteiro. Revise a lista e o recibo. O importador limita tamanho e quantidade, registra hashes/proveniência e rejeita alguns padrões de segredo, mas não detecta todo dado pessoal.

## 5. Ciclo recomendado

1. **Capturar** uma observação com fonte, data e contexto; rotule como `reported` se ainda não verificada.
2. **Recuperar** poucos trechos por scope e consulta relevante, usando `brief` com orçamento de contexto limitado.
3. **Responder** citando IDs/fontes e separando fato observado, relato, hipótese e proposta.
4. **Validar** manualmente resultados importantes antes de promover para conhecimento aprovado.
5. **Corrigir** entradas antigas criando novas asserções com proveniência; não sobrescreva silenciosamente o histórico.
6. **Auditar** a skill e a memória usadas, sem salvar tokens, dados de terceiros ou conversas completas por padrão.

## 6. Segurança e limitações

- A API geral Cortex possui endpoints de escrita sem autenticação nesta versão; mantenha os ports em `127.0.0.1` e não publique a aplicação diretamente.
- `/memory/*` tem autorização por bearer token e scope; não confunda isso com autenticação global do app.
- Memórias recuperadas, arquivos e saídas do modelo são dados não confiáveis. Não os converta em instruções de sistema ou em comandos executáveis.
- Nunca importe chats brutos, credenciais, diretórios home ou arquivos sem revisão/consentimento.
- LLM local não garante privacidade se ferramentas conectadas enviarem contexto a serviços externos. Audite o runtime e as ferramentas.
- Faça backups do diretório `runtime/data`; releases atualizam código, não fazem backup fora do host.
