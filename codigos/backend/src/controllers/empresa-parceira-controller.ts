import { Hono } from "hono";
import { z } from "zod";
import { apresentarEmpresa, apresentarResgate, apresentarVantagem } from "@/controllers/http/apresentacao.ts";
import { lerCorpo, respostaDeErro, responder } from "@/controllers/http/http.ts";
import type { SessaoJwt, VariaveisSessao } from "@/controllers/http/sessao-jwt.ts";
import { CATEGORIAS_VANTAGEM } from "@/models/entities/vantagem.ts";
import type { ServicoEmpresaParceira } from "@/models/services/servico-empresa-parceira.ts";
import type { ServicoResgate } from "@/models/services/servico-resgate.ts";
import type { ServicoVantagem } from "@/models/services/servico-vantagem.ts";

const dadosEmpresa = { nome: z.string(), email: z.email() };
const esquemaCadastro = z.object({ ...dadosEmpresa, login: z.string(), senha: z.string() });
const esquemaAtualizacao = z.object(dadosEmpresa);
const esquemaVantagem = z.object({
  descricao: z.string(),
  foto: z.string(),
  custoEmMoedas: z.number(),
  categoria: z.enum(CATEGORIAS_VANTAGEM).optional(),
  percentualDesconto: z.number().nullable().optional(),
  valorBeneficio: z.number().nullable().optional(),
  informacoesUso: z.string().nullable().optional(),
});

const lerId = (raw: string): number | undefined => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : undefined;
};

type Servicos = Readonly<{
  empresa: ServicoEmpresaParceira;
  vantagem: ServicoVantagem;
  resgate: ServicoResgate;
}>;

export function criarEmpresaParceiraController({ empresa, vantagem, resgate }: Servicos, sessao: SessaoJwt) {
  const app = new Hono<VariaveisSessao>();
  const somenteEmpresa = sessao.exigir("EMPRESA_PARCEIRA");

  app.post("/empresas", async (c) => {
    const corpo = await lerCorpo(c, esquemaCadastro);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    return responder(c, await empresa.cadastrar(corpo.valor), apresentarEmpresa, 201);
  });

  app.get("/empresa", somenteEmpresa, async (c) =>
    responder(c, await empresa.consultar(c.get("sessaoId")), apresentarEmpresa),
  );

  app.put("/empresa", somenteEmpresa, async (c) => {
    const corpo = await lerCorpo(c, esquemaAtualizacao);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    return responder(c, await empresa.atualizar(c.get("sessaoId"), corpo.valor), apresentarEmpresa);
  });

  app.delete("/empresa", somenteEmpresa, async (c) => {
    const excluida = await empresa.excluir(c.get("sessaoId"));
    return excluida.ok ? c.body(null, 204) : respostaDeErro(c, excluida.erro);
  });

  app.get("/empresa/vantagens", somenteEmpresa, async (c) =>
    c.json((await vantagem.listarDaEmpresa(c.get("sessaoId"))).map(apresentarVantagem)),
  );

  app.post("/empresa/vantagens", somenteEmpresa, async (c) => {
    const corpo = await lerCorpo(c, esquemaVantagem);
    if (!corpo.ok) return respostaDeErro(c, corpo.erro);
    return responder(c, await vantagem.cadastrar(c.get("sessaoId"), corpo.valor), apresentarVantagem, 201);
  });

  app.get("/empresa/resgates", somenteEmpresa, async (c) =>
    c.json((await resgate.listarDaEmpresa(c.get("sessaoId"))).map(apresentarResgate)),
  );

  app.patch("/empresa/resgates/:id/confirmar", somenteEmpresa, async (c) => {
    const id = lerId(c.req.param("id"));
    if (!id) return respostaDeErro(c, { tipo: "VALIDACAO", mensagem: "ID do resgate inválido." });
    return responder(c, await resgate.confirmar(id, c.get("sessaoId")), apresentarResgate);
  });

  app.patch("/empresa/resgates/:id/expirar", somenteEmpresa, async (c) => {
    const id = lerId(c.req.param("id"));
    if (!id) return respostaDeErro(c, { tipo: "VALIDACAO", mensagem: "ID do resgate inválido." });
    return responder(c, await resgate.expirar(id, c.get("sessaoId")), apresentarResgate);
  });

  app.get("/empresa/resgates/:id/documento", somenteEmpresa, async (c) => {
    const id = lerId(c.req.param("id"));
    if (!id) return respostaDeErro(c, { tipo: "VALIDACAO", mensagem: "ID do resgate inválido." });
    return responder(c, await resgate.obterDocumento(id, c.get("sessaoId"), "EMPRESA_PARCEIRA"), (doc) => doc);
  });

  return app;
}
