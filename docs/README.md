# Documentação do Projeto

--

## Interfaces:


1. Tela do estudante![tela do estudante](img/telaEstudante.png)

2. Tela do extrato do estudante ![tela do estudante: extratos](img/telaEstudanteExtratos.png)

3. Tela do professor ![tela do professor](img/telaProfessor.png)

4. Email mailpit ![Email mailsplit](img/mailPitRequest.png)


# Laboratório 5 — Release 3 (Lab05S01)
**Sistema de Moeda Estudantil** — PUC Minas (Engenharia de Software)

## Funcionalidades Selecionadas
1. **2.3 — Controle do ciclo de vida dos resgates** (Padrão GoF: *State*)
2. **2.4 — Emissão de cupons e comprovantes de resgate** (Padrão GoF: *Factory Method*)

---

## 1. Funcionalidade 2.3 — Controle do ciclo de vida dos resgates

### 1.1 Problema de Projeto
Um resgate de vantagem passa pelos estados `SOLICITADO`, `AGUARDANDO_UTILIZACAO`, `CONFIRMADO`, `CANCELADO` e `EXPIRADO`. Cada estado impõe regras específicas de transição (por exemplo, um resgate `CONFIRMADO` não pode retornar a `SOLICITADO` nem ser cancelado) e dispara ações associadas (como estorno de moedas ao aluno no cancelamento antes do uso). Implementar essas regras com blocos extensos de `if/else` ou `switch` dentro do serviço gera alto acoplamento e dificulta manutenção.

### 1.2 Responsabilidades Envolvidas
- **`EstadoResgate` e estados concretos (`models/entities/resgate/estado-resgate.ts`)**: validar transições permitidas para o estado atual, impedir transições inválidas retornando `Resultado` com erro `CONFLITO` e indicar se a transição exige estorno.
- **`Resgate` (`models/entities/transacao.ts`)**: armazenar `status`, `expiraEm`, `confirmadoEm` e `canceladoEm` de forma imutável.
- **`ServicoResgate` (`models/services/servico-resgate.ts`)**: orquestrar transações atômicas via `UnidadeDeTrabalho`, validar titularidade, delegar a transição ao `estadoDe(resgate.status)` e executar o estorno de saldo quando sinalizado.
- **`AlunoController` e `EmpresaParceiraController` (`controllers/`)**: validar JWT/papel, ler parâmetros HTTP e traduzir `Resultado<T>` em respostas HTTP.

### 1.3 Justificativa dos Padrões (GoF e GRASP)
- **GoF — State**: cada situação do resgate (`EstadoSolicitado`, `EstadoAguardandoUtilizacao`, `EstadoConfirmado`, `EstadoCancelado`, `EstadoExpirado`) herda de `EstadoBase`, que bloqueia por padrão transições inválidas. Cada classe concreta sobrescreve apenas as transições válidas daquele estado, eliminando condicionais extensas.
- **GRASP — Polymorphism**: o serviço invoca `estadoDe(r.status).confirmar(...)`, `cancelar(...)`, `expirar(...)` ou `disponibilizar(...)` sem nenhum `if/switch` sobre o status.
- **GRASP — Information Expert**: cada estado concreto concentra exclusivamente o conhecimento sobre quais transições e efeitos lhe pertencem.
- **GRASP — High Cohesion & Low Coupling**: regras de ciclo de vida ficam isoladas no domínio (`models/entities/resgate`), sem dependência de HTTP, Prisma ou SMTP.
- **GRASP — Controller**: `AlunoController` e `EmpresaParceiraController` recebem os eventos externos (`PATCH .../cancelar`, `PATCH .../confirmar`, `PATCH .../expirar`) e delegam ao serviço.

### 1.4 Integração com a Arquitetura Existente
- **Prisma (`prisma/schema.prisma`, `mapeadores.ts`, `repositorios-prisma.ts`)**: adicionado enum `StatusResgate` e colunas `status`, `expira_em`, `confirmado_em` e `cancelado_em` na tabela `resgate`, mais os métodos `buscarResgatePorId`, `atualizarResgate` e `listarResgatesPorEmpresa` em `TransacaoRepository`.
- **Domínio e Serviço**: `ServicoResgate` passa a registrar o resgate em `SOLICITADO`, avançar imediatamente para `AGUARDANDO_UTILIZACAO` após emitir o documento e expor `confirmar`, `cancelar`, `expirar` e `listarDaEmpresa`.
- **Controllers**: novas rotas `PATCH /aluno/resgates/:id/cancelar`, `GET /empresa/resgates`, `PATCH /empresa/resgates/:id/confirmar` e `PATCH /empresa/resgates/:id/expirar`.

### 1.5 Diagrama de Estados — `Resgate` 


![diagrama de Estados](img/diagramaDeEstado.png)


### 1.6 Diagrama de Visao - 

![diagrama de visao](img/diagramaDeVisao.png)

## 2.4 Diagrama de Resgate

![diagrama de resgate](img/diagramaDeResgate)

## 2.5 Diagrama de Visao Comprovante

![diagrama de visao do comprovante](img/diagramDeVisaoComprovante.png)