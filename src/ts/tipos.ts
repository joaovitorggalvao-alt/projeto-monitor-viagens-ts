// ===== Tipos do projeto =====
// Este arquivo só descreve a FORMA dos dados. Não tem lógica nem acessa o DOM.

/** Valor especial do filtro: mostra as despesas de todas as categorias. */
export const FILTRO_TODAS = "todas";

/** Identificador de uma categoria (ex.: "passagens"). */
export type CategoriaId = string;

/** O filtro da lista é "todas" ou o id de uma categoria. */
export type FiltroCategoria = typeof FILTRO_TODAS | CategoriaId;

/** Classificação de uma categoria (ou do saldo) em relação ao limite. */
export type Situacao = "dentro" | "proximo" | "acima";

/** Tipo das mensagens mostradas ao usuário. */
export type TipoMensagem = "info" | "sucesso" | "erro" | "aviso";

export interface Categoria {
    readonly id: CategoriaId;
    nome: string;
    /** Limite de gasto da categoria, em reais. */
    limite: number;
}

/** Entidade principal do projeto: um gasto da viagem. */
export interface Despesa {
    readonly id: string;
    /** Id da categoria à qual a despesa pertence. */
    categoria: CategoriaId;
    descricao: string;
    valor: number;
    pago: boolean;
    /** Anotação opcional (ex.: "pagar no cartão"). */
    observacao?: string;
}

/** Uma despesa que ainda não tem id (o id é gerado ao adicionar). */
export type NovaDespesa = Omit<Despesa, "id">;
export type NovaCategoria = Omit<Categoria, "id">;

export interface EstadoApp {
    nomeViagem: string;
    orcamento: number;
    categorias: Categoria[];
    despesas: Despesa[];
    filtro: FiltroCategoria;
}

/** Valores digitados no formulário de despesa (ainda como texto). */
export interface EntradaDespesa {
    categoria: string;
    descricao: string;
    valor: string;
    observacao: string;
    pago: boolean;
}

export type CampoDespesa = "categoria" | "descricao" | "valor" | "observacao";
export type CampoCategoria = "nome" | "limite";

/** Resultado de uma validação: ou deu certo (com os dados) ou falhou (com campo e mensagem). */
export type ResultadoValidacao<TDados, TCampo extends string> =
    | { readonly ok: true; readonly dados: TDados }
    | { readonly ok: false; readonly campo: TCampo; readonly erro: string };

export interface Resumo {
    totalGasto: number;
    media: number;
    categoriasAcima: number;
    saldo: number;
    limiteMedio: number;
    totalPago: number;
    totalAPagar: number;
    situacaoSaldo: Situacao;
}
