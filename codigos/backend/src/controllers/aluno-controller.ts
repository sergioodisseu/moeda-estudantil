import { Hono } from "hono";
import { z } from "zod";
import {
  apresentarAluno,
  apresentarExtrato,
  apresentarResgate,
  apresentarVantagem,
} from "@/controllers/http/apresentacao.ts";
import { lerCorpo, respostaDeErro, responder } from "@/controllers/http/http.ts";
import type { SessaoJwt, VariaveisSessao } from "@/controllers/http/sessao-jwt.ts";
import type { ServicoAluno } from "@/models/services/servico-aluno.ts";
import type { ServicoExtrato } from "@/models/services/servico-extrato.ts";
import type { ServicoResgate } from "@/models/services/servico-resgate.ts";
import type { ServicoVantagem } from "@/models/services/servico-vantagem.ts";

const dadosAluno = {
  nome: z.string(),
  email: z.email(),
  cpf: z.string(),
  rg: z.string(),
  endereco: z.string(),
  curso: z.string(),
  instituicaoId: z.number().int(),
};
const esquemaCadastro = z.object({ ...dadosAluno, login: z.string(), senha: z.string() });
const esquemaAtualizacao = z.object(dadosAluno);
const esquemaResgate = z.object({ vantagemId: z.number().int() });

const lerId = (raw: string): number | undefined => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

type Servicos = Readonly<{
  aluno: ServicoAluno;
  extrato: ServicoExtrato;
  resgate: ServicoResgate;
  vantagem: ServicoVantagem;
}>;

export function criarAlunoController({ aluno, extrato, resgate, vantagem }: Servicos, sessao: SessaoJwt) {
  const app = new Hono<VariaveisSessao>();
  const somenteAluno = sessao.exigir("ALUNO");

  app.get("/instituicoes", async (c) => c.json(await aluno.listarInstituicoes()));

  app.post("/alunos", async (c) => {
    const corpo = await lerCorpo(c, esquemaCadastro);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    return responder(c, await aluno.cadastrar(corpo.valor), apresentarAluno, 201);
  });

  app.get("/aluno", somenteAluno, async (c) => responder(c, await aluno.consultar(c.get("sessaoId")), apresentarAluno));

  app.put("/aluno", somenteAluno, async (c) => {
    const corpo = await lerCorpo(c, esquemaAtualizacao);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    return responder(c, await aluno.atualizar(c.get("sessaoId"), corpo.valor), apresentarAluno);
  });

  app.delete("/aluno", somenteAluno, async (c) => {
    const excluido = await aluno.excluir(c.get("sessaoId"));
    return excluido.ok ? c.body(null, 204) : respostaDeErro(c, excluido.erro);
  });

  app.get("/aluno/extrato", somenteAluno, async (c) =>
    responder(c, await extrato.doAluno(c.get("sessaoId")), apresentarExtrato),
  );

  app.get("/aluno/vantagens", somenteAluno, async (c) =>
    c.json((await vantagem.listarCatalogo()).map(apresentarVantagem)),
  );

  app.post("/aluno/resgates", somenteAluno, async (c) => {
    const corpo = await lerCorpo(c, esquemaResgate);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    const trocado = await resgate.trocar(c.get("sessaoId"), corpo.valor.vantagemId);
    return responder(c, trocado, (r) => ({ ...apresentarResgate(r), saldo: r.aluno.saldo }), 201);
  });

  app.patch("/aluno/resgates/:id/cancelar", somenteAluno, async (c) => {
    const id = lerId(c.req.param("id"));
    if (!id) return respostaDeErro(c, { tipo: "VALIDACAO", mensagem: "ID do resgate inválido." });
    return responder(c, await resgate.cancelar(id, c.get("sessaoId")), apresentarResgate);
  });

  app.get("/aluno/resgates/:id/documento", somenteAluno, async (c) => {
    const id = lerId(c.req.param("id"));
    if (!id) return respostaDeErro(c, { tipo: "VALIDACAO", mensagem: "ID do resgate inválido." });
    return responder(c, await resgate.obterDocumento(id, c.get("sessaoId"), "ALUNO"), (doc) => doc);
  });

  return app;
}
