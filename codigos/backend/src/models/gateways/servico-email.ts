import type { MensagemEmailDocumento } from "@/models/entities/documentos/documento-resgate.ts";
import type { EnvioMoedas, Resgate } from "@/models/entities/transacao.ts";

export type Registro = Readonly<{
  erro: (mensagem: string, causa?: unknown) => void;
}>;

export type ServicoEmail = Readonly<{
  notificarRecebimentoMoedas: (envio: EnvioMoedas) => Promise<void>;
  enviarCupom: (resgate: Resgate) => Promise<void>;
  enviarConferencia: (resgate: Resgate) => Promise<void>;
  enviarDocumentoResgate: (mensagem: MensagemEmailDocumento) => Promise<void>;
}>;