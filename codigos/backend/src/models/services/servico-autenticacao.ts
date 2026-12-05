import { autenticar, type Usuario, type VerificarSenha } from "@/models/entities/usuario.ts";
import { falha, sucesso, type Resultado } from "@/models/shared/resultado.ts";
import type { UnidadeDeTrabalho } from "@/models/repositories/repositorios.ts";

export type Perfil = "ALUNO" | "PROFESSOR" | "EMPRESA_PARCEIRA";

export type Sessao = Readonly<{ id: number; perfil: Perfil; nome: string }>;

type Dependencias = Readonly<{ persistencia: UnidadeDeTrabalho; verificarSenha: VerificarSenha }>;

/** Contrato comum a todos os perfis que podem se autenticar (AlunoRepository, ProfessorRepository, ...). */
type BuscaPorLogin = Readonly<{ buscarPorLogin(login: string): Promise<(Usuario & Readonly<{ nome: string }>) | undefined> }>;

export function criarServicoAutenticacao({ persistencia, verificarSenha }: Dependencias) {
  const { alunos, professores, empresas } = persistencia.repositorios;

  /**
   * GRASP Polymorphism + Protected Variations: cada perfil é tratado pela mesma interface
   * (buscarPorLogin), sem uma cadeia de if por tipo de usuário. O Record<Perfil, ...> obriga,
   * em tempo de compilação, que todo perfil novo seja mapeado aqui — e só aqui.
   */
  const buscadorPorPerfil: Readonly<Record<Perfil, BuscaPorLogin>> = {
    ALUNO: alunos,
    PROFESSOR: professores,
    EMPRESA_PARCEIRA: empresas,
  };

  async function localizar(login: string) {
    for (const perfil of Object.keys(buscadorPorPerfil) as Perfil[]) {
      const usuario = await buscadorPorPerfil[perfil].buscarPorLogin(login);
      if (usuario) return { perfil, usuario };
    }
    return undefined;
  }

  async function autenticarUsuario(login: string, senha: string): Promise<Resultado<Sessao>> {
    const encontrado = await localizar(login);
    if (!encontrado || !(await autenticar(encontrado.usuario, login, senha, verificarSenha))) {
      return falha("CREDENCIAIS_INVALIDAS", "Login ou senha inválidos.");
    }
    return sucesso({ id: encontrado.usuario.id, perfil: encontrado.perfil, nome: encontrado.usuario.nome });
  }

  return { autenticar: autenticarUsuario };
}

export type ServicoAutenticacao = ReturnType<typeof criarServicoAutenticacao>;
