import type { EmpresaParceira } from "@/models/entities/empresa-parceira.ts";
import { falha, sucesso, type Resultado } from "@/models/shared/resultado.ts";
import { exigirTextos, inteiroPositivo } from "@/models/shared/validacao.ts";

export const CATEGORIAS_VANTAGEM = ["RESTAURANTE", "MENSALIDADE", "PRODUTO"] as const;

export type CategoriaVantagem = (typeof CATEGORIAS_VANTAGEM)[number];

export type DadosVantagem = Readonly<{
  descricao: string;
  foto: string;
  custoEmMoedas: number;
  categoria?: CategoriaVantagem;
  percentualDesconto?: number | null;
  valorBeneficio?: number | null;
  informacoesUso?: string | null;
}>;

export type NovaVantagem = Readonly<{
  descricao: string;
  foto: string;
  custoEmMoedas: number;
  categoria: CategoriaVantagem;
  percentualDesconto: number | null;
  valorBeneficio: number | null;
  informacoesUso: string | null;
  empresa: EmpresaParceira;
}>;

export type Vantagem = NovaVantagem & Readonly<{ id: number }>;

function categoriaValida(valor: string): valor is CategoriaVantagem {
  return (CATEGORIAS_VANTAGEM as readonly string[]).includes(valor);
}

/** EmpresaParceira.cadastrarVantagem(descricao, foto, custo, categoria?) */
export function cadastrarVantagem(
  empresa: EmpresaParceira,
  dados: DadosVantagem,
): Resultado<NovaVantagem> {
  const {
    descricao,
    foto,
    custoEmMoedas,
    categoria = "PRODUTO",
    percentualDesconto = null,
    valorBeneficio = null,
    informacoesUso = null,
  } = dados;

  const validados = exigirTextos({ descricao, foto }, { descricao: "Descrição", foto: "Foto" });
  if (!validados.ok) return validados;

  if (!inteiroPositivo(custoEmMoedas)) {
    return falha("VALIDACAO", "O custo em moedas deve ser um inteiro positivo.");
  }

  if (!categoriaValida(categoria)) {
    return falha("VALIDACAO", "Categoria de vantagem inválida.");
  }

  if (
    percentualDesconto !== null &&
    (!Number.isFinite(percentualDesconto) || percentualDesconto <= 0 || percentualDesconto > 100)
  ) {
    return falha("VALIDACAO", "O percentual de desconto deve ser maior que 0 e no máximo 100.");
  }

  if (valorBeneficio !== null && (!Number.isFinite(valorBeneficio) || valorBeneficio <= 0)) {
    return falha("VALIDACAO", "O valor do benefício deve ser maior que zero.");
  }

  const instrucoesNormalizadas = informacoesUso?.trim() || null;

  return sucesso({
    ...validados.valor,
    custoEmMoedas,
    categoria,
    percentualDesconto,
    valorBeneficio,
    informacoesUso: instrucoesNormalizadas,
    empresa,
  });
}