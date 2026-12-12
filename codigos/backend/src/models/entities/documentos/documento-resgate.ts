import type { Resgate } from "@/models/entities/transacao.ts";
import type { CategoriaVantagem } from "@/models/entities/vantagem.ts";

export type TipoDocumento = "CUPOM_RESTAURANTE" | "COMPROVANTE_MENSALIDADE" | "VOUCHER_PRODUTO";

export type MensagemEmailDocumento = Readonly<{
  destinatario: string;
  assunto: string;
  texto: string;
}>;

export type DocumentoSerializado = Readonly<{
  tipo: TipoDocumento;
  categoria: CategoriaVantagem;
  titulo: string;
  resgateId: number;
  codigo: string;
  aluno: string;
  vantagem: string;
  empresa: string;
  validoAte: Date;
  detalhes: Readonly<Record<string, string>>;
}>;

export abstract class DocumentoResgate {
  abstract readonly tipo: TipoDocumento;
  abstract readonly categoria: CategoriaVantagem;
  abstract readonly titulo: string;

  constructor(
    protected readonly resgate: Resgate,
    readonly codigo: string,
  ) {}

  protected abstract detalhes(): Readonly<Record<string, string>>;

  serializar(): DocumentoSerializado {
    return {
      tipo: this.tipo,
      categoria: this.categoria,
      titulo: this.titulo,
      resgateId: this.resgate.id,
      codigo: this.codigo,
      aluno: this.resgate.aluno.nome,
      vantagem: this.resgate.vantagem.descricao,
      empresa: this.resgate.vantagem.empresa.nome,
      validoAte: this.resgate.expiraEm,
      detalhes: this.detalhes(),
    };
  }

  paraEmail(): MensagemEmailDocumento {
    const linhas = Object.entries(this.detalhes())
      .map(([k, v]) => `- ${k}: ${v}`)
      .join("\n");

    return {
      destinatario: this.resgate.aluno.email,
      assunto: `${this.titulo} (${this.codigo})`,
      texto: [
        `Olá, ${this.resgate.aluno.nome}!`,
        "",
        `${this.titulo}`,
        `Resgate: #${this.resgate.id}`,
        `Código: ${this.codigo}`,
        `Validade: ${this.resgate.expiraEm.toLocaleDateString("pt-BR")}`,
        "",
        linhas,
      ].join("\n"),
    };
  }
}

export class CupomRestaurante extends DocumentoResgate {
  readonly tipo = "CUPOM_RESTAURANTE" as const;
  readonly categoria = "RESTAURANTE" as const;
  readonly titulo = "Cupom de Desconto em Restaurante";

  protected detalhes(): Readonly<Record<string, string>> {
    const { vantagem, valor } = this.resgate;
    const desconto = vantagem.percentualDesconto
      ? `${vantagem.percentualDesconto}% de desconto`
      : vantagem.valorBeneficio
        ? `R$ ${vantagem.valorBeneficio.toFixed(2)} de desconto`
        : `${valor} moedas`;

    return {
      Estabelecimento: vantagem.empresa.nome,
      Desconto: desconto,
      "Informações de uso": vantagem.informacoesUso ?? "Apresente este código no estabelecimento.",
    };
  }
}

export class ComprovanteMensalidade extends DocumentoResgate {
  readonly tipo = "COMPROVANTE_MENSALIDADE" as const;
  readonly categoria = "MENSALIDADE" as const;
  readonly titulo = "Comprovante de Desconto em Mensalidade";

  protected detalhes(): Readonly<Record<string, string>> {
    const { aluno, vantagem, valor } = this.resgate;
    const beneficio = vantagem.valorBeneficio ? `R$ ${vantagem.valorBeneficio.toFixed(2)}` : `${valor} moedas`;

    return {
      "Identificação do aluno": `${aluno.nome} (CPF: ${aluno.cpf})`,
      "Valor do benefício": beneficio,
      "Empresa parceira": vantagem.empresa.nome,
    };
  }
}

export class VoucherProduto extends DocumentoResgate {
  readonly tipo = "VOUCHER_PRODUTO" as const;
  readonly categoria = "PRODUTO" as const;
  readonly titulo = "Voucher de Aquisição de Produto";

  protected detalhes(): Readonly<Record<string, string>> {
    const { vantagem } = this.resgate;

    return {
      Produto: vantagem.descricao,
      "Empresa parceira": vantagem.empresa.nome,
      "Informações para retirada":
        vantagem.informacoesUso ?? "Apresente este código e um documento na empresa parceira.",
    };
  }
}