import type { Aluno } from "@/models/entities/aluno.ts";
import type { Professor } from "@/models/entities/professor.ts";
import type { Vantagem } from "@/models/entities/vantagem.ts";

export const STATUS_RESGATE = [
  "SOLICITADO",
  "AGUARDANDO_UTILIZACAO",
  "CONFIRMADO",
  "CANCELADO",
  "EXPIRADO",
] as const;

export type StatusResgate = (typeof STATUS_RESGATE)[number];

type TransacaoBase = Readonly<{ id: number; dataHora: Date; valor: number }>;

export type EnvioMoedas = TransacaoBase &
  Readonly<{ tipo: "ENVIO_MOEDAS"; motivo: string; professor: Professor; aluno: Aluno }>;

export type Resgate = TransacaoBase &
  Readonly<{
    tipo: "RESGATE";
    codigo: string;
    status: StatusResgate;
    expiraEm: Date;
    confirmadoEm: Date | null;
    canceladoEm: Date | null;
    aluno: Aluno;
    vantagem: Vantagem;
  }>;

/** União discriminada: representa Transacao (abstrata) generalizada por EnvioMoedas e Resgate. */
export type Transacao = EnvioMoedas | Resgate;

export type NovoEnvioMoedas = Omit<EnvioMoedas, "id">;
export type NovoResgate = Omit<Resgate, "id">;

const PRAZO_PADRAO_CUPOM_DIAS = 30;

/** Cria um NovoResgate no estado inicial SOLICITADO. */
export function criarSolicitacaoResgate(
  aluno: Aluno,
  vantagem: Vantagem,
  codigo: string,
  agora: Date = new Date(),
  prazoEmDias: number = PRAZO_PADRAO_CUPOM_DIAS,
): NovoResgate {
  const expiraEm = new Date(agora.getTime() + prazoEmDias * 24 * 60 * 60 * 1000);

  return {
    tipo: "RESGATE",
    dataHora: agora,
    valor: vantagem.custoEmMoedas,
    codigo,
    status: "SOLICITADO",
    expiraEm,
    confirmadoEm: null,
    canceladoEm: null,
    aluno,
    vantagem,
  };
}