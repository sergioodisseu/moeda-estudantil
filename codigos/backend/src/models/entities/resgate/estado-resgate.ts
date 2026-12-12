import type { Resgate, StatusResgate } from "@/models/entities/transacao.ts";
import { falha, sucesso, type Resultado } from "@/models/shared/resultado.ts";

const ERRO_TRANSICAO = "CONFLITO" as const;

export type TransicaoResgate = Readonly<{
  resgate: Resgate;
  estornar: boolean;
}>;

export interface EstadoResgate {
  readonly status: StatusResgate;
  disponibilizar(resgate: Resgate, codigoDocumento: string): Resultado<TransicaoResgate>;
  confirmar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate>;
  cancelar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate>;
  expirar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate>;
}

abstract class EstadoResgateBase implements EstadoResgate {
  public abstract readonly status: StatusResgate;

  public disponibilizar(_resgate: Resgate, _codigoDocumento: string): Resultado<TransicaoResgate> {
    return falha(
      ERRO_TRANSICAO,
      `Não é permitido disponibilizar cupom para um resgate no estado ${this.status}.`,
    );
  }

  public confirmar(_resgate: Resgate, _agora: Date): Resultado<TransicaoResgate> {
    return falha(
      ERRO_TRANSICAO,
      `Não é permitido confirmar utilização de um resgate no estado ${this.status}.`,
    );
  }

  public cancelar(_resgate: Resgate, _agora: Date): Resultado<TransicaoResgate> {
    return falha(
      ERRO_TRANSICAO,
      `Não é permitido cancelar um resgate no estado ${this.status}.`,
    );
  }

  public expirar(_resgate: Resgate, _agora: Date): Resultado<TransicaoResgate> {
    return falha(
      ERRO_TRANSICAO,
      `Não é permitido expirar um resgate no estado ${this.status}.`,
    );
  }
}

export class EstadoSolicitado extends EstadoResgateBase {
  public readonly status = "SOLICITADO" as const;

  public override disponibilizar(
    resgate: Resgate,
    codigoDocumento: string,
  ): Resultado<TransicaoResgate> {
    return sucesso({
      resgate: {
        ...resgate,
        codigo: codigoDocumento,
        status: "AGUARDANDO_UTILIZACAO",
      },
      estornar: false,
    });
  }

  public override cancelar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate> {
    return sucesso({
      resgate: {
        ...resgate,
        status: "CANCELADO",
        canceladoEm: agora,
      },
      estornar: true,
    });
  }
}

export class EstadoAguardandoUtilizacao extends EstadoResgateBase {
  public readonly status = "AGUARDANDO_UTILIZACAO" as const;

  public override confirmar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate> {
    if (agora > resgate.expiraEm) {
      return falha(ERRO_TRANSICAO, "O prazo de utilização deste cupom já expirou.");
    }

    return sucesso({
      resgate: {
        ...resgate,
        status: "CONFIRMADO",
        confirmadoEm: agora,
      },
      estornar: false,
    });
  }

  public override cancelar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate> {
    return sucesso({
      resgate: {
        ...resgate,
        status: "CANCELADO",
        canceladoEm: agora,
      },
      estornar: true,
    });
  }

  public override expirar(resgate: Resgate, agora: Date): Resultado<TransicaoResgate> {
    if (agora <= resgate.expiraEm) {
      return falha(ERRO_TRANSICAO, "O cupom ainda está dentro do prazo de validade.");
    }

    return sucesso({
      resgate: {
        ...resgate,
        status: "EXPIRADO",
      },
      estornar: false,
    });
  }
}

export class EstadoConfirmado extends EstadoResgateBase {
  public readonly status = "CONFIRMADO" as const;
}

export class EstadoCancelado extends EstadoResgateBase {
  public readonly status = "CANCELADO" as const;
}

export class EstadoExpirado extends EstadoResgateBase {
  public readonly status = "EXPIRADO" as const;
}

const ESTADOS_RESGATE: Readonly<Record<StatusResgate, EstadoResgate>> = {
  SOLICITADO: new EstadoSolicitado(),
  AGUARDANDO_UTILIZACAO: new EstadoAguardandoUtilizacao(),
  CONFIRMADO: new EstadoConfirmado(),
  CANCELADO: new EstadoCancelado(),
  EXPIRADO: new EstadoExpirado(),
};

export function estadoDe(status: StatusResgate): EstadoResgate {
  return ESTADOS_RESGATE[status];
}

export function disponibilizarResgate(
  resgate: Resgate,
  codigoDocumento: string,
): Resultado<TransicaoResgate> {
  return estadoDe(resgate.status).disponibilizar(resgate, codigoDocumento);
}

export function confirmarResgate(
  resgate: Resgate,
  agora: Date = new Date(),
): Resultado<TransicaoResgate> {
  return estadoDe(resgate.status).confirmar(resgate, agora);
}

export function cancelarResgate(
  resgate: Resgate,
  agora: Date = new Date(),
): Resultado<TransicaoResgate> {
  return estadoDe(resgate.status).cancelar(resgate, agora);
}

export function expirarResgate(
  resgate: Resgate,
  agora: Date = new Date(),
): Resultado<TransicaoResgate> {
  return estadoDe(resgate.status).expirar(resgate, agora);
}