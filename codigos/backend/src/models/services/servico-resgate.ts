import { resgatarVantagem } from "@/models/entities/aluno.ts";
import type { DocumentoSerializado } from "@/models/entities/documentos/documento-resgate.ts";
import { emitirDocumentoResgate } from "@/models/entities/documentos/fabrica-documento-resgate.ts";
import { estadoDe, type TransicaoResgate } from "@/models/entities/resgate/estado-resgate.ts";
import type { Resgate } from "@/models/entities/transacao.ts";
import type { Registro, ServicoEmail } from "@/models/gateways/servico-email.ts";
import type { UnidadeDeTrabalho } from "@/models/repositories/repositorios.ts";
import { aposCommit, comoResultado, naoEncontrado } from "@/models/services/apoio.ts";
import { sucesso, type Resultado } from "@/models/shared/resultado.ts";

const PRAZO_CUPOM_MS = 30 * 24 * 60 * 60 * 1000;

type Dependencias = Readonly<{
  persistencia: UnidadeDeTrabalho;
  email: ServicoEmail;
  registro: Registro;
  agora: () => Date;
  gerarCodigo: () => string;
}>;

/** UC14 Trocar moedas por vantagem + 2.3 Ciclo de vida (State) + 2.4 Documentos (Factory Method). */
export function criarServicoResgate({ persistencia, email, registro, agora, gerarCodigo }: Dependencias) {
  const executarResgate = (alunoId: number, vantagemId: number) =>
    persistencia.executar(async ({ alunos, vantagens, transacoes }) => {
      const aluno = await alunos.buscarPorId(alunoId);
      if (!aluno) return naoEncontrado("Aluno");
      const vantagem = await vantagens.buscarPorId(vantagemId);
      if (!vantagem) return naoEncontrado("Vantagem");
      const alunoAtualizado = resgatarVantagem(aluno, vantagem);
      if (!alunoAtualizado.ok) return alunoAtualizado;

      await alunos.atualizarSaldo(aluno.id, aluno.saldo, alunoAtualizado.valor.saldo);

      const dataHora = agora();
      const solicitado = await transacoes.registrarResgate({
        tipo: "RESGATE",
        dataHora,
        valor: vantagem.custoEmMoedas,
        codigo: gerarCodigo(),
        status: "SOLICITADO",
        expiraEm: new Date(dataHora.getTime() + PRAZO_CUPOM_MS),
        confirmadoEm: null,
        canceladoEm: null,
        aluno: alunoAtualizado.valor,
        vantagem,
      });

      const documento = emitirDocumentoResgate(solicitado, gerarCodigo);
      const transicao = estadoDe(solicitado.status).disponibilizar(solicitado, documento.codigo);
      if (!transicao.ok) return transicao;

      const resgate = await transacoes.atualizarResgate(transicao.valor.resgate);
      return sucesso({ resgate, documento });
    });

  const transicionar = (
    resgateId: number,
    pertenceAoUsuario: (r: Resgate) => boolean,
    aplicar: (r: Resgate) => Resultado<TransicaoResgate>,
  ): Promise<Resultado<Resgate>> =>
    comoResultado(() =>
      persistencia.executar(async ({ alunos, transacoes }) => {
        const resgate = await transacoes.buscarResgatePorId(resgateId);
        if (!resgate || !pertenceAoUsuario(resgate)) return naoEncontrado("Resgate");

        const transicao = aplicar(resgate);
        if (!transicao.ok) return transicao;

        if (transicao.valor.estornar) {
          const aluno = await alunos.buscarPorId(resgate.aluno.id);
          if (!aluno) return naoEncontrado("Aluno");
          await alunos.atualizarSaldo(aluno.id, aluno.saldo, aluno.saldo + resgate.valor);
        }

        return sucesso(await transacoes.atualizarResgate(transicao.valor.resgate));
      }),
    );

  async function trocar(alunoId: number, vantagemId: number): Promise<Resultado<Resgate>> {
    const resultado = await comoResultado(() => executarResgate(alunoId, vantagemId));
    if (!resultado.ok) return resultado;

    const { resgate, documento } = resultado.valor;
    await aposCommit(registro, "Falha ao enviar email do resgate", [
      () => email.enviarDocumentoResgate(documento.paraEmail()),
      () => email.enviarConferencia(resgate),
    ]);
    return sucesso(resgate);
  }

  const confirmar = (resgateId: number, empresaId: number) =>
    transicionar(
      resgateId,
      (r) => r.vantagem.empresa.id === empresaId,
      (r) => estadoDe(r.status).confirmar(r, agora()),
    );

  const cancelar = (resgateId: number, alunoId: number) =>
    transicionar(
      resgateId,
      (r) => r.aluno.id === alunoId,
      (r) => estadoDe(r.status).cancelar(r, agora()),
    );

  const expirar = (resgateId: number, empresaId: number) =>
    transicionar(
      resgateId,
      (r) => r.vantagem.empresa.id === empresaId,
      (r) => estadoDe(r.status).expirar(r, agora()),
    );

  const listarDaEmpresa = (empresaId: number): Promise<readonly Resgate[]> =>
    persistencia.repositorios.transacoes.listarResgatesPorEmpresa(empresaId);

  const obterDocumento = (
    resgateId: number,
    usuarioId: number,
    papel: "ALUNO" | "EMPRESA_PARCEIRA",
  ): Promise<Resultado<DocumentoSerializado>> =>
    comoResultado(async () => {
      const resgate = await persistencia.repositorios.transacoes.buscarResgatePorId(resgateId);
      const autorizado =
        resgate && (papel === "ALUNO" ? resgate.aluno.id === usuarioId : resgate.vantagem.empresa.id === usuarioId);
      if (!autorizado) return naoEncontrado("Resgate");
      return sucesso(emitirDocumentoResgate(resgate).serializar());
    });

  return { trocar, confirmar, cancelar, expirar, listarDaEmpresa, obterDocumento };
}

export type ServicoResgate = ReturnType<typeof criarServicoResgate>;