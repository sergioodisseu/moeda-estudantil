import {
  ComprovanteMensalidade,
  CupomRestaurante,
  VoucherProduto,
  type DocumentoResgate,
} from "@/models/entities/documentos/documento-resgate.ts";
import type { Resgate } from "@/models/entities/transacao.ts";
import type { CategoriaVantagem } from "@/models/entities/vantagem.ts";

export abstract class FabricaDocumentoResgate {
  protected abstract criar(resgate: Resgate, codigo: string): DocumentoResgate;

  emitir(resgate: Resgate, gerarCodigo?: () => string): DocumentoResgate {
    const codigo = gerarCodigo ? gerarCodigo() : resgate.codigo;
    return this.criar(resgate, codigo);
  }
}

class FabricaCupomRestaurante extends FabricaDocumentoResgate {
  protected criar(resgate: Resgate, codigo: string): DocumentoResgate {
    return new CupomRestaurante(resgate, codigo);
  }
}

class FabricaComprovanteMensalidade extends FabricaDocumentoResgate {
  protected criar(resgate: Resgate, codigo: string): DocumentoResgate {
    return new ComprovanteMensalidade(resgate, codigo);
  }
}

class FabricaVoucherProduto extends FabricaDocumentoResgate {
  protected criar(resgate: Resgate, codigo: string): DocumentoResgate {
    return new VoucherProduto(resgate, codigo);
  }
}

const FABRICAS: Readonly<Record<CategoriaVantagem, FabricaDocumentoResgate>> = {
  RESTAURANTE: new FabricaCupomRestaurante(),
  MENSALIDADE: new FabricaComprovanteMensalidade(),
  PRODUTO: new FabricaVoucherProduto(),
};

export const emitirDocumentoResgate = (resgate: Resgate, gerarCodigo?: () => string): DocumentoResgate =>
  FABRICAS[resgate.vantagem.categoria].emitir(resgate, gerarCodigo);