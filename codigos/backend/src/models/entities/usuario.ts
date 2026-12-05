import { falha, sucesso, type Resultado } from "@/models/shared/resultado.ts";
import { textoPreenchido } from "@/models/shared/validacao.ts";

export type Usuario = Readonly<{ id: number; login: string; senhaHash: string }>;

/** Credenciais de acesso já prontas para persistir (a senha em texto puro nunca sai daqui). */
export type Credenciais = Readonly<{ login: string; senhaHash: string }>;

export type VerificarSenha = (senha: string, senhaHash: string) => Promise<boolean>;

export type GerarHashSenha = (senha: string) => Promise<string>;

/** Usuario.autenticar(login, senha): boolean — a verificação do hash é injetada (I/O fica fora do domínio). */
export async function autenticar(
  usuario: Usuario,
  login: string,
  senha: string,
  verificarSenha: VerificarSenha,
): Promise<boolean> {
  return usuario.login === login && (await verificarSenha(senha, usuario.senhaHash));
}

/**
 * GRASP Information Expert: Usuario é o dono de login/senhaHash, então é ele quem conhece
 * as regras para criar credenciais válidas. Antes, essa regra estava duplicada nos serviços
 * de Aluno e de Empresa Parceira.
 */
export async function criarCredenciais(login: string, senha: string, gerarHashSenha: GerarHashSenha): Promise<Resultado<Credenciais>> {
  if (!textoPreenchido(login) || senha === "") return falha("VALIDACAO", "Login e senha são obrigatórios.");
  return sucesso({ login: login.trim(), senhaHash: await gerarHashSenha(senha) });
}
