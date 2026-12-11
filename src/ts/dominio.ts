// ===== Regras do projeto (sem DOM) =====
// Aqui ficam os cálculos, as validações e as funções que "alteram" o estado.
// Como nada aqui depende do navegador, tudo pode ser testado com `npm test`.

import {
    FILTRO_TODAS,
    type Categoria,
    type CategoriaId,
    type CampoCategoria,
    type CampoDespesa,
    type Despesa,
    type EntradaDespesa,
    type EstadoApp,
    type FiltroCategoria,
    type NovaCategoria,
    type NovaDespesa,
    type ResultadoValidacao,
    type Resumo,
    type Situacao,
} from "./tipos.js";

// ----- Limites do domínio -----
export const PERCENTUAL_DE_ATENCAO = 0.8; // 80% do limite já é "próximo"
export const PERCENTUAL_SALDO_BAIXO = 0.1; // saldo menor que 10% do orçamento
export const VALOR_MAXIMO = 1_000_000;
export const ORCAMENTO_MAXIMO = 100_000_000;
export const TAMANHO_MAXIMO_NOME = 40;
export const TAMANHO_MAXIMO_DESCRICAO = 60;
export const TAMANHO_MAXIMO_OBSERVACAO = 100;

// ----- Utilidades -----
const formatadorDeMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatarMoeda(valor: number): string {
    return formatadorDeMoeda.format(valor);
}

/** Arredonda para 2 casas para evitar erros como 0.1 + 0.2 = 0.30000000000000004. */
export function arredondar(valor: number): number {
    return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** Converte texto em número. Devolve null se estiver vazio ou não for um número válido. */
export function converterParaNumero(texto: string): number | null {
    const limpo = texto.trim().replace(",", ".");
    if (limpo === "") {
        return null;
    }
    const numero = Number(limpo);
    return Number.isFinite(numero) ? numero : null;
}

let contadorDeIds = 0;

export function gerarId(prefixo: string): string {
    contadorDeIds += 1;
    return `${prefixo}-${Date.now().toString(36)}-${contadorDeIds}`;
}

function garantirExaustivo(valor: never): never {
    throw new Error(`Situação inesperada: ${String(valor)}`);
}

// ----- Cálculos -----
export function somarValores(despesas: readonly Despesa[]): number {
    let total = 0;
    for (const despesa of despesas) {
        total += despesa.valor;
    }
    return arredondar(total);
}

export function somarPorPagamento(despesas: readonly Despesa[], pago: boolean): number {
    let total = 0;
    for (const despesa of despesas) {
        if (despesa.pago === pago) {
            total += despesa.valor;
        }
    }
    return arredondar(total);
}

export function totalDaCategoria(despesas: readonly Despesa[], categoriaId: CategoriaId): number {
    let total = 0;
    for (const despesa of despesas) {
        if (despesa.categoria === categoriaId) {
            total += despesa.valor;
        }
    }
    return arredondar(total);
}

export function calcularMedia(total: number, quantidade: number): number {
    return quantidade > 0 ? total / quantidade : 0;
}

export function calcularSaldo(orcamento: number, totalGasto: number): number {
    return arredondar(orcamento - totalGasto);
}

export function calcularPercentualDoLimite(valor: number, limite: number): number {
    return limite > 0 ? (valor / limite) * 100 : 0;
}

export function classificarCategoria(valor: number, limite: number): Situacao {
    if (valor > limite) {
        return "acima";
    } else if (valor >= limite * PERCENTUAL_DE_ATENCAO) {
        return "proximo";
    } else {
        return "dentro";
    }
}

export function classificarSaldo(orcamento: number, saldo: number): Situacao {
    if (saldo < 0) {
        return "acima";
    } else if (saldo < orcamento * PERCENTUAL_SALDO_BAIXO) {
        return "proximo";
    } else {
        return "dentro";
    }
}

export function traduzirSituacao(situacao: Situacao): string {
    switch (situacao) {
        case "acima":
            return "Acima do limite";
        case "proximo":
            return "Próximo do limite";
        case "dentro":
            return "Dentro do limite";
        default:
            return garantirExaustivo(situacao);
    }
}

export function traduzirSituacaoDoSaldo(situacao: Situacao): string {
    switch (situacao) {
        case "acima":
            return "Orçamento estourado";
        case "proximo":
            return "Saldo baixo";
        case "dentro":
            return "Dentro do orçamento";
        default:
            return garantirExaustivo(situacao);
    }
}

export function contarCategoriasAcima(categorias: readonly Categoria[], despesas: readonly Despesa[]): number {
    let quantidade = 0;
    for (const categoria of categorias) {
        const total = totalDaCategoria(despesas, categoria.id);
        if (classificarCategoria(total, categoria.limite) === "acima") {
            quantidade++;
        }
    }
    return quantidade;
}

export function calcularLimiteMedio(categorias: readonly Categoria[]): number {
    let soma = 0;
    for (const categoria of categorias) {
        soma += categoria.limite;
    }
    return calcularMedia(soma, categorias.length);
}

export function calcularResumo(estado: EstadoApp): Resumo {
    const totalGasto = somarValores(estado.despesas);
    const saldo = calcularSaldo(estado.orcamento, totalGasto);
    return {
        totalGasto,
        media: calcularMedia(totalGasto, estado.categorias.length),
        categoriasAcima: contarCategoriasAcima(estado.categorias, estado.despesas),
        saldo,
        limiteMedio: calcularLimiteMedio(estado.categorias),
        totalPago: somarPorPagamento(estado.despesas, true),
        totalAPagar: somarPorPagamento(estado.despesas, false),
        situacaoSaldo: classificarSaldo(estado.orcamento, saldo),
    };
}

// ----- Buscas e filtro -----
/** Devolve a categoria ou undefined, se o id não existir. */
export function buscarCategoria(categorias: readonly Categoria[], id: CategoriaId): Categoria | undefined {
    return categorias.find((categoria) => categoria.id === id);
}

export function filtrarPorCategoria(despesas: readonly Despesa[], filtro: FiltroCategoria): Despesa[] {
    if (filtro === FILTRO_TODAS) {
        return [...despesas];
    }
    return despesas.filter((despesa) => despesa.categoria === filtro);
}

/** Regra do saldo: uma despesa "ultrapassa" quando o valor é maior que o saldo disponível. */
export function ultrapassaSaldo(valor: number, saldo: number): boolean {
    return valor > saldo;
}

// ----- Validação -----
function falha<TCampo extends string>(campo: TCampo, erro: string) {
    return { ok: false, campo, erro } as const;
}

export function validarDespesa(
    entrada: EntradaDespesa,
    categorias: readonly Categoria[],
): ResultadoValidacao<NovaDespesa, CampoDespesa> {
    if (categorias.length === 0) {
        return falha("categoria", "Cadastre uma categoria antes de adicionar despesas.");
    }
    if (entrada.categoria === "" || buscarCategoria(categorias, entrada.categoria) === undefined) {
        return falha("categoria", "Escolha uma categoria para a despesa.");
    }

    const descricao = entrada.descricao.trim();
    if (descricao === "") {
        return falha("descricao", "Informe uma descrição para a despesa.");
    }
    if (descricao.length > TAMANHO_MAXIMO_DESCRICAO) {
        return falha("descricao", `A descrição deve ter no máximo ${TAMANHO_MAXIMO_DESCRICAO} caracteres.`);
    }

    const valor = converterParaNumero(entrada.valor);
    if (valor === null) {
        return falha("valor", "Informe um valor numérico válido.");
    }
    if (valor <= 0) {
        return falha("valor", "O valor deve ser maior que zero.");
    }
    if (valor > VALOR_MAXIMO) {
        return falha("valor", `O valor deve ser de no máximo ${formatarMoeda(VALOR_MAXIMO)}.`);
    }

    const observacao = entrada.observacao.trim();
    if (observacao.length > TAMANHO_MAXIMO_OBSERVACAO) {
        return falha("observacao", `A observação deve ter no máximo ${TAMANHO_MAXIMO_OBSERVACAO} caracteres.`);
    }

    const dados: NovaDespesa = {
        categoria: entrada.categoria,
        descricao,
        valor: arredondar(valor),
        pago: entrada.pago,
        ...(observacao !== "" ? { observacao } : {}),
    };
    return { ok: true, dados };
}

export function validarCategoria(
    nome: string,
    limiteTexto: string,
    existentes: readonly Categoria[],
): ResultadoValidacao<NovaCategoria, CampoCategoria> {
    const nomeLimpo = nome.trim();
    if (nomeLimpo === "") {
        return falha("nome", "Informe o nome da categoria.");
    }
    if (nomeLimpo.length > TAMANHO_MAXIMO_NOME) {
        return falha("nome", `O nome deve ter no máximo ${TAMANHO_MAXIMO_NOME} caracteres.`);
    }
    const jaExiste = existentes.some((categoria) => categoria.nome.toLowerCase() === nomeLimpo.toLowerCase());
    if (jaExiste) {
        return falha("nome", "Já existe uma categoria com esse nome.");
    }

    const limite = converterParaNumero(limiteTexto);
    if (limite === null) {
        return falha("limite", "Informe um limite numérico válido.");
    }
    if (limite <= 0) {
        return falha("limite", "O limite deve ser maior que zero.");
    }
    if (limite > VALOR_MAXIMO) {
        return falha("limite", `O limite deve ser de no máximo ${formatarMoeda(VALOR_MAXIMO)}.`);
    }
    return { ok: true, dados: { nome: nomeLimpo, limite: arredondar(limite) } };
}

export function validarOrcamento(texto: string): ResultadoValidacao<number, "orcamento"> {
    const orcamento = converterParaNumero(texto);
    if (orcamento === null) {
        return falha("orcamento", "Informe um orçamento numérico válido.");
    }
    if (orcamento <= 0) {
        return falha("orcamento", "O orçamento deve ser maior que zero.");
    }
    if (orcamento > ORCAMENTO_MAXIMO) {
        return falha("orcamento", `O orçamento deve ser de no máximo ${formatarMoeda(ORCAMENTO_MAXIMO)}.`);
    }
    return { ok: true, dados: arredondar(orcamento) };
}

// ----- Atualização do estado (funções puras: devolvem um estado novo) -----
export function adicionarDespesa(estado: EstadoApp, dados: NovaDespesa): EstadoApp {
    const despesa: Despesa = { id: gerarId("desp"), ...dados };
    return { ...estado, despesas: [...estado.despesas, despesa] };
}

export function removerDespesa(estado: EstadoApp, id: string): EstadoApp {
    return { ...estado, despesas: estado.despesas.filter((despesa) => despesa.id !== id) };
}

export function alternarPagamento(estado: EstadoApp, id: string): EstadoApp {
    const despesas = estado.despesas.map((despesa) =>
        despesa.id === id ? { ...despesa, pago: !despesa.pago } : despesa,
    );
    return { ...estado, despesas };
}

export function adicionarCategoria(estado: EstadoApp, dados: NovaCategoria): EstadoApp {
    const categoria: Categoria = { id: gerarId("cat"), ...dados };
    return { ...estado, categorias: [...estado.categorias, categoria] };
}

/** Remove a categoria e também as despesas que pertenciam a ela. */
export function removerCategoria(estado: EstadoApp, id: CategoriaId): EstadoApp {
    return {
        ...estado,
        categorias: estado.categorias.filter((categoria) => categoria.id !== id),
        despesas: estado.despesas.filter((despesa) => despesa.categoria !== id),
        filtro: estado.filtro === id ? FILTRO_TODAS : estado.filtro,
    };
}

export function definirFiltro(estado: EstadoApp, filtro: FiltroCategoria): EstadoApp {
    return { ...estado, filtro };
}

// ----- Dados iniciais -----
export function criarEstadoInicial(): EstadoApp {
    const categorias: Categoria[] = [
        { id: "passagens", nome: "Passagens", limite: 800 },
        { id: "hospedagem", nome: "Hospedagem", limite: 800 },
        { id: "alimentacao", nome: "Alimentação", limite: 800 },
        { id: "transporte", nome: "Transporte local", limite: 800 },
        { id: "passeios", nome: "Passeios", limite: 800 },
        { id: "compras", nome: "Compras e lembranças", limite: 800 },
    ];

    const despesas: Despesa[] = [
        { id: "d1", categoria: "passagens", descricao: "Passagem de ida", valor: 700, pago: true },
        { id: "d2", categoria: "passagens", descricao: "Passagem de volta", valor: 700, pago: true },
        { id: "d3", categoria: "hospedagem", descricao: "Entrada da pousada", valor: 650, pago: true },
        { id: "d4", categoria: "hospedagem", descricao: "Restante da pousada", valor: 650, pago: false },
        { id: "d5", categoria: "alimentacao", descricao: "Restaurantes e lanches", valor: 750, pago: false },
        { id: "d6", categoria: "transporte", descricao: "Transfer do aeroporto", valor: 180, pago: true },
        {
            id: "d7",
            categoria: "transporte",
            descricao: "Aluguel de buggy",
            valor: 240,
            pago: false,
            observacao: "Reservar com antecedência",
        },
        { id: "d8", categoria: "passeios", descricao: "Passeio das piscinas naturais", valor: 280, pago: true },
        { id: "d9", categoria: "passeios", descricao: "Passeio de jangada", valor: 400, pago: false },
        { id: "d10", categoria: "compras", descricao: "Lembranças para a família", valor: 350, pago: false },
    ];

    return {
        nomeViagem: "Porto de Galinhas",
        orcamento: 5000,
        categorias,
        despesas,
        filtro: FILTRO_TODAS,
    };
}
