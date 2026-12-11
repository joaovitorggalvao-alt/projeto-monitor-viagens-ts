// ===== Parte do navegador (DOM) =====
// Lê o que o usuário digitou, chama as regras de dominio.ts e atualiza a tela.
// Nenhum innerHTML é usado: o conteúdo entra por textContent ou createElement.

import {
    adicionarCategoria,
    adicionarDespesa,
    alternarPagamento,
    arredondar,
    buscarCategoria,
    calcularPercentualDoLimite,
    calcularResumo,
    classificarCategoria,
    criarEstadoInicial,
    definirFiltro,
    filtrarPorCategoria,
    formatarMoeda,
    removerCategoria,
    removerDespesa,
    totalDaCategoria,
    traduzirSituacao,
    traduzirSituacaoDoSaldo,
    ultrapassaSaldo,
    validarCategoria,
    validarDespesa,
    validarOrcamento,
} from "./dominio.js";
import {
    FILTRO_TODAS,
    type Despesa,
    type EstadoApp,
    type NovaDespesa,
    type Situacao,
    type TipoMensagem,
} from "./tipos.js";

// ----- Estilos (classes escritas por extenso para o Tailwind encontrá-las) -----
const estilosDaSituacao: Record<Situacao, string> = {
    acima: "bg-red-100 text-red-800",
    proximo: "bg-amber-100 text-amber-800",
    dentro: "bg-emerald-100 text-emerald-800",
};
const coresDaBarra: Record<Situacao, string> = {
    acima: "bg-red-500",
    proximo: "bg-amber-500",
    dentro: "bg-emerald-500",
};
const baseDoSelo = "mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ";
const estilosDaMensagem: Record<TipoMensagem, string> = {
    info: "bg-sky-50 text-sky-900 ring-1 ring-sky-200",
    sucesso: "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200",
    erro: "bg-red-50 text-red-900 ring-1 ring-red-200",
    aviso: "bg-amber-50 text-amber-900 ring-1 ring-amber-300",
};
const baseDaMensagem = "mt-3 rounded-xl px-4 py-3 text-sm font-medium ";

// ----- Acesso seguro aos elementos (verificação de null) -----
function buscarElemento<T extends HTMLElement>(id: string, tipo: new () => T): T {
    const elemento = document.getElementById(id);
    if (elemento === null) {
        throw new Error(`Elemento #${id} não encontrado no HTML.`);
    }
    if (!(elemento instanceof tipo)) {
        throw new Error(`Elemento #${id} não é do tipo esperado.`);
    }
    return elemento;
}

function obterElementos() {
    return {
        nomeViagem: buscarElemento("nome-viagem", HTMLElement),
        orcamentoTotal: buscarElemento("orcamento-total", HTMLElement),
        limiteCategoria: buscarElemento("limite-categoria", HTMLElement),
        totalGasto: buscarElemento("total-gasto", HTMLElement),
        mediaGastos: buscarElemento("media-gastos", HTMLElement),
        categoriasAcima: buscarElemento("categorias-acima", HTMLElement),
        saldoOrcamento: buscarElemento("saldo-orcamento", HTMLElement),
        situacaoSaldo: buscarElemento("situacao-saldo", HTMLElement),
        inputNome: buscarElemento("input-nome-viagem", HTMLInputElement),
        inputOrcamento: buscarElemento("input-orcamento", HTMLInputElement),
        mensagemViagem: buscarElemento("mensagem-viagem", HTMLElement),
        formCategoria: buscarElemento("form-categoria", HTMLFormElement),
        nomeCat: buscarElemento("nome-cat", HTMLInputElement),
        limiteCat: buscarElemento("limite-cat", HTMLInputElement),
        mensagemCategoria: buscarElemento("mensagem-categoria", HTMLElement),
        mensagemCategorias: buscarElemento("mensagem-categorias", HTMLElement),
        gridCategorias: buscarElemento("grid-categorias", HTMLElement),
        formDespesa: buscarElemento("form-despesa", HTMLFormElement),
        categoriaDesp: buscarElemento("categoria-desp", HTMLSelectElement),
        descricaoDesp: buscarElemento("descricao-desp", HTMLInputElement),
        valorDesp: buscarElemento("valor-desp", HTMLInputElement),
        observacaoDesp: buscarElemento("observacao-desp", HTMLInputElement),
        pagoDesp: buscarElemento("pago-desp", HTMLInputElement),
        mensagemDespesa: buscarElemento("mensagem-despesa", HTMLElement),
        confirmacao: buscarElemento("confirmacao-saldo", HTMLElement),
        textoConfirmacao: buscarElemento("texto-confirmacao", HTMLElement),
        botaoConfirmar: buscarElemento("botao-confirmar-despesa", HTMLButtonElement),
        botaoCancelar: buscarElemento("botao-cancelar-despesa", HTMLButtonElement),
        filtroCategoria: buscarElemento("filtro-categoria", HTMLSelectElement),
        resultadoFiltro: buscarElemento("resultado-filtro", HTMLElement),
        listaDespesas: buscarElemento("lista-despesas", HTMLElement),
        despesasVazio: buscarElemento("despesas-vazio", HTMLElement),
        totalPago: buscarElemento("total-pago", HTMLElement),
        totalAPagar: buscarElemento("total-a-pagar", HTMLElement),
        totalRoteiro: buscarElemento("total-roteiro", HTMLElement),
        listaPago: buscarElemento("lista-pago", HTMLElement),
        listaAPagar: buscarElemento("lista-a-pagar", HTMLElement),
    };
}

const el = obterElementos();

// ----- Estado da aplicação -----
let estado: EstadoApp = criarEstadoInicial();
/** Despesa que passou do saldo e aguarda confirmação do usuário. */
let despesaPendente: NovaDespesa | null = null;

// ----- Utilidades de DOM -----
function criarElemento<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    classes: string,
    texto?: string,
): HTMLElementTagNameMap[K] {
    const elemento = document.createElement(tag);
    elemento.className = classes;
    if (texto !== undefined) {
        elemento.textContent = texto;
    }
    return elemento;
}

function mostrarMensagem(area: HTMLElement, tipo: TipoMensagem, texto: string): void {
    area.className = baseDaMensagem + estilosDaMensagem[tipo];
    area.setAttribute("role", tipo === "erro" || tipo === "aviso" ? "alert" : "status");
    area.textContent = texto;
}

function limparMarcacaoDeErro(...campos: HTMLElement[]): void {
    for (const campo of campos) {
        campo.removeAttribute("aria-invalid");
    }
}

function marcarCampoComErro(campo: HTMLElement): void {
    campo.setAttribute("aria-invalid", "true");
    campo.focus();
}

// ----- Renderização -----
function atualizarIndicadores(): void {
    const resumo = calcularResumo(estado);
    el.nomeViagem.textContent = estado.nomeViagem;
    el.orcamentoTotal.textContent = formatarMoeda(estado.orcamento);
    el.limiteCategoria.textContent = formatarMoeda(resumo.limiteMedio);
    el.totalGasto.textContent = formatarMoeda(resumo.totalGasto);
    el.mediaGastos.textContent = formatarMoeda(resumo.media);
    el.categoriasAcima.textContent = String(resumo.categoriasAcima);
    el.saldoOrcamento.textContent = formatarMoeda(resumo.saldo);
    el.situacaoSaldo.textContent = traduzirSituacaoDoSaldo(resumo.situacaoSaldo);
    el.situacaoSaldo.className = baseDoSelo + estilosDaSituacao[resumo.situacaoSaldo];
    el.totalPago.textContent = formatarMoeda(resumo.totalPago);
    el.totalAPagar.textContent = formatarMoeda(resumo.totalAPagar);
    el.totalRoteiro.textContent = formatarMoeda(resumo.totalPago + resumo.totalAPagar);
}

function criarCartaoDeCategoria(categoriaId: string): HTMLElement | null {
    const categoria = buscarCategoria(estado.categorias, categoriaId);
    if (categoria === undefined) {
        return null;
    }
    const total = totalDaCategoria(estado.despesas, categoria.id);
    const situacao = classificarCategoria(total, categoria.limite);
    const percentual = Math.round(calcularPercentualDoLimite(total, categoria.limite));
    const quantidade = filtrarPorCategoria(estado.despesas, categoria.id).length;

    const cartao = criarElemento("article", "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200");

    const topo = criarElemento("div", "flex items-start justify-between gap-3");
    const titulos = criarElemento("div", "min-w-0");
    titulos.append(
        criarElemento("h3", "truncate font-display text-lg font-bold text-slate-900", categoria.nome),
        criarElemento("p", "text-xs text-slate-500", `Limite individual: ${formatarMoeda(categoria.limite)}`),
    );
    const situacaoBloco = criarElemento("div", "shrink-0 text-right");
    situacaoBloco.append(
        criarElemento("p", "text-xs text-slate-500", "Situação"),
        criarElemento(
            "p",
            "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold " + estilosDaSituacao[situacao],
            traduzirSituacao(situacao),
        ),
    );
    topo.append(titulos, situacaoBloco);

    const meio = criarElemento("div", "mt-4 flex items-end justify-between gap-3");
    const valorBloco = criarElemento("div", "");
    valorBloco.append(
        criarElemento("p", "text-xs text-slate-500", `Valor gasto (${quantidade} ${quantidade === 1 ? "despesa" : "despesas"})`),
        criarElemento("p", "font-display text-2xl font-extrabold text-slate-900", formatarMoeda(total)),
    );
    const acoes = criarElemento("div", "flex shrink-0 gap-2");
    const botaoVer = criarElemento(
        "button",
        "rounded-full px-3 py-1.5 text-xs font-semibold text-sky-900 ring-1 ring-sky-300 transition-colors hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
        "Ver despesas",
    );
    botaoVer.type = "button";
    botaoVer.setAttribute("aria-label", `Ver despesas de ${categoria.nome}`);
    botaoVer.addEventListener("click", () => {
        estado = definirFiltro(estado, categoria.id);
        atualizarAplicacao();
        el.filtroCategoria.focus();
    });
    const botaoRemover = criarElemento(
        "button",
        "rounded-full px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-300 transition-colors hover:bg-red-50 hover:text-red-700 hover:ring-red-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500",
        "Remover",
    );
    botaoRemover.type = "button";
    botaoRemover.setAttribute("aria-label", `Remover categoria ${categoria.nome} e suas despesas`);
    botaoRemover.addEventListener("click", () => {
        estado = removerCategoria(estado, categoria.id);
        cancelarConfirmacao();
        atualizarAplicacao();
        mostrarMensagem(el.mensagemCategorias, "sucesso", `Categoria "${categoria.nome}" removida.`);
    });
    acoes.append(botaoVer, botaoRemover);
    meio.append(valorBloco, acoes);

    const trilho = criarElemento("div", "mt-4 h-2 overflow-hidden rounded-full bg-slate-100");
    trilho.setAttribute("aria-hidden", "true");
    const barra = criarElemento("div", "h-full rounded-full " + coresDaBarra[situacao]);
    barra.style.width = `${Math.min(percentual, 100)}%`;
    trilho.append(barra);

    cartao.append(topo, meio, trilho, criarElemento("p", "mt-1.5 text-xs font-medium text-slate-600", `${percentual}% do limite usado`));
    return cartao;
}

function renderizarCategorias(): void {
    el.gridCategorias.replaceChildren();
    if (estado.categorias.length === 0) {
        el.gridCategorias.append(
            criarElemento(
                "div",
                "rounded-2xl border-2 border-dashed border-slate-300 bg-white/60 p-8 text-center text-slate-600",
                "Nenhuma categoria cadastrada. Use o formulário ao lado para adicionar.",
            ),
        );
        return;
    }
    for (const categoria of estado.categorias) {
        const cartao = criarCartaoDeCategoria(categoria.id);
        if (cartao !== null) {
            el.gridCategorias.append(cartao);
        }
    }
}

function renderizarSelects(): void {
    const valorDaCategoria = el.categoriaDesp.value;
    el.categoriaDesp.replaceChildren(new Option("Selecione uma categoria", ""));
    el.filtroCategoria.replaceChildren(new Option("Todas as categorias", FILTRO_TODAS));
    for (const categoria of estado.categorias) {
        el.categoriaDesp.append(new Option(categoria.nome, categoria.id));
        el.filtroCategoria.append(new Option(categoria.nome, categoria.id));
    }
    if (buscarCategoria(estado.categorias, valorDaCategoria) !== undefined) {
        el.categoriaDesp.value = valorDaCategoria;
    }
    el.filtroCategoria.value = estado.filtro;
}

function criarItemDaDespesa(despesa: Despesa): HTMLElement {
    const categoria = buscarCategoria(estado.categorias, despesa.categoria);
    const item = criarElemento("li", "flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200");

    const texto = criarElemento("div", "min-w-0 flex-1");
    texto.append(
        criarElemento("p", "font-semibold text-slate-900", despesa.descricao),
        criarElemento("p", "text-xs text-slate-500", categoria?.nome ?? "Sem categoria"),
    );
    if (despesa.observacao !== undefined) {
        texto.append(criarElemento("p", "mt-0.5 text-xs italic text-slate-500", despesa.observacao));
    }

    const valor = criarElemento("p", "font-display text-lg font-bold text-slate-900", formatarMoeda(despesa.valor));

    const marcador = criarElemento("label", "flex items-center gap-2 text-xs font-semibold text-slate-700");
    const caixa = criarElemento("input", "size-4 accent-teal-700");
    caixa.type = "checkbox";
    caixa.checked = despesa.pago;
    caixa.addEventListener("change", () => {
        estado = alternarPagamento(estado, despesa.id);
        atualizarAplicacao();
    });
    marcador.append(caixa, document.createTextNode("Pago"));

    const remover = criarElemento(
        "button",
        "rounded-full px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-300 transition-colors hover:bg-red-50 hover:text-red-700 hover:ring-red-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500",
        "Remover",
    );
    remover.type = "button";
    remover.setAttribute("aria-label", `Remover despesa ${despesa.descricao}`);
    remover.addEventListener("click", () => {
        estado = removerDespesa(estado, despesa.id);
        atualizarAplicacao();
        mostrarMensagem(el.mensagemDespesa, "sucesso", `Despesa "${despesa.descricao}" removida.`);
    });

    item.append(texto, valor, marcador, remover);
    return item;
}

function renderizarDespesas(): void {
    const visiveis = filtrarPorCategoria(estado.despesas, estado.filtro);
    el.listaDespesas.replaceChildren(...visiveis.map(criarItemDaDespesa));

    const vazio = visiveis.length === 0;
    el.despesasVazio.hidden = !vazio;
    if (vazio) {
        el.despesasVazio.textContent =
            estado.despesas.length === 0
                ? "Nenhuma despesa cadastrada ainda. Use o formulário para adicionar a primeira."
                : "Nenhuma despesa encontrada nesta categoria.";
    }

    const categoria = buscarCategoria(estado.categorias, estado.filtro);
    const total = visiveis.reduce((soma, despesa) => soma + despesa.valor, 0);
    const quantidade = visiveis.length;
    el.resultadoFiltro.textContent =
        `${quantidade} ${quantidade === 1 ? "despesa" : "despesas"}` +
        (categoria !== undefined ? ` em ${categoria.nome}` : " no total") +
        ` · ${formatarMoeda(arredondar(total))}`;
}

function criarItemDoRoteiro(despesa: Despesa): HTMLElement {
    const linha = criarElemento("li", "relative flex items-center justify-between gap-3 py-2.5 pl-6 text-sm");
    const marcador = criarElemento(
        "span",
        despesa.pago
            ? "absolute -left-[9px] top-1/2 size-4 -translate-y-1/2 rounded-full bg-teal-600 ring-4 ring-teal-50"
            : "absolute -left-[9px] top-1/2 size-4 -translate-y-1/2 rounded-full border-2 border-sky-600 bg-white ring-4 ring-sky-50",
    );
    marcador.setAttribute("aria-hidden", "true");
    linha.append(
        marcador,
        criarElemento("span", "text-slate-700", despesa.descricao),
        criarElemento("span", "font-semibold text-slate-900", formatarMoeda(despesa.valor)),
    );
    return linha;
}

function renderizarRoteiro(): void {
    el.listaPago.replaceChildren(...estado.despesas.filter((d) => d.pago).map(criarItemDoRoteiro));
    el.listaAPagar.replaceChildren(...estado.despesas.filter((d) => !d.pago).map(criarItemDoRoteiro));
}

function atualizarAplicacao(): void {
    atualizarIndicadores();
    renderizarCategorias();
    renderizarSelects();
    renderizarDespesas();
    renderizarRoteiro();
    const resumo = calcularResumo(estado);
    console.log(
        `Viagem: ${estado.nomeViagem} | Gasto total: ${formatarMoeda(resumo.totalGasto)} | Saldo: ${formatarMoeda(resumo.saldo)}`,
    );
}

// ----- Confirmação quando a despesa ultrapassa o saldo -----
function cancelarConfirmacao(): void {
    despesaPendente = null;
    el.confirmacao.hidden = true;
}

function limparFormularioDeDespesa(): void {
    el.descricaoDesp.value = "";
    el.valorDesp.value = "";
    el.observacaoDesp.value = "";
    el.pagoDesp.checked = false;
    limparMarcacaoDeErro(el.categoriaDesp, el.descricaoDesp, el.valorDesp, el.observacaoDesp);
}

function confirmarDespesa(dados: NovaDespesa): void {
    estado = adicionarDespesa(estado, dados);
    cancelarConfirmacao();
    limparFormularioDeDespesa();
    atualizarAplicacao();
    const resumo = calcularResumo(estado);
    mostrarMensagem(
        el.mensagemDespesa,
        resumo.saldo < 0 ? "aviso" : "sucesso",
        `Despesa "${dados.descricao}" adicionada. Saldo atual: ${formatarMoeda(resumo.saldo)}.`,
    );
    el.descricaoDesp.focus();
}

// ----- Eventos -----
function aoEnviarDespesa(evento: SubmitEvent): void {
    evento.preventDefault();
    cancelarConfirmacao();
    limparMarcacaoDeErro(el.categoriaDesp, el.descricaoDesp, el.valorDesp, el.observacaoDesp);

    const resultado = validarDespesa(
        {
            categoria: el.categoriaDesp.value,
            descricao: el.descricaoDesp.value,
            valor: el.valorDesp.value,
            observacao: el.observacaoDesp.value,
            pago: el.pagoDesp.checked,
        },
        estado.categorias,
    );

    if (!resultado.ok) {
        mostrarMensagem(el.mensagemDespesa, "erro", resultado.erro);
        const campos = {
            categoria: el.categoriaDesp,
            descricao: el.descricaoDesp,
            valor: el.valorDesp,
            observacao: el.observacaoDesp,
        };
        marcarCampoComErro(campos[resultado.campo]);
        return;
    }

    const saldo = calcularResumo(estado).saldo;
    if (ultrapassaSaldo(resultado.dados.valor, saldo)) {
        despesaPendente = resultado.dados;
        el.textoConfirmacao.textContent =
            `Atenção: ${formatarMoeda(resultado.dados.valor)} ultrapassa o saldo disponível ` +
            `(${formatarMoeda(saldo)}). Deseja adicionar mesmo assim?`;
        el.confirmacao.hidden = false;
        mostrarMensagem(el.mensagemDespesa, "aviso", "A despesa ainda não foi adicionada. Confirme ou cancele abaixo.");
        el.botaoCancelar.focus();
        return;
    }

    confirmarDespesa(resultado.dados);
}

function aoEnviarCategoria(evento: SubmitEvent): void {
    evento.preventDefault();
    limparMarcacaoDeErro(el.nomeCat, el.limiteCat);
    const resultado = validarCategoria(el.nomeCat.value, el.limiteCat.value, estado.categorias);
    if (!resultado.ok) {
        mostrarMensagem(el.mensagemCategoria, "erro", resultado.erro);
        marcarCampoComErro(resultado.campo === "nome" ? el.nomeCat : el.limiteCat);
        return;
    }
    estado = adicionarCategoria(estado, resultado.dados);
    el.formCategoria.reset();
    atualizarAplicacao();
    mostrarMensagem(el.mensagemCategoria, "sucesso", `Categoria "${resultado.dados.nome}" adicionada.`);
    el.nomeCat.focus();
}

function aoAlterarOrcamento(): void {
    limparMarcacaoDeErro(el.inputOrcamento);
    const resultado = validarOrcamento(el.inputOrcamento.value);
    if (!resultado.ok) {
        mostrarMensagem(el.mensagemViagem, "erro", resultado.erro);
        el.inputOrcamento.setAttribute("aria-invalid", "true");
        return;
    }
    estado = { ...estado, orcamento: resultado.dados };
    mostrarMensagem(el.mensagemViagem, "sucesso", `Orçamento atualizado para ${formatarMoeda(resultado.dados)}.`);
    atualizarAplicacao();
}

function aoAlterarNome(): void {
    const nome = el.inputNome.value.trim();
    estado = { ...estado, nomeViagem: nome === "" ? "Viagem" : nome };
    atualizarAplicacao();
}

function iniciar(): void {
    el.formCategoria.addEventListener("submit", aoEnviarCategoria);
    el.formDespesa.addEventListener("submit", aoEnviarDespesa);
    el.inputOrcamento.addEventListener("input", aoAlterarOrcamento);
    el.inputNome.addEventListener("input", aoAlterarNome);
    el.filtroCategoria.addEventListener("change", () => {
        estado = definirFiltro(estado, el.filtroCategoria.value);
        atualizarAplicacao();
    });
    el.botaoConfirmar.addEventListener("click", () => {
        if (despesaPendente !== null) {
            confirmarDespesa(despesaPendente);
        }
    });
    el.botaoCancelar.addEventListener("click", () => {
        cancelarConfirmacao();
        mostrarMensagem(el.mensagemDespesa, "info", "Despesa cancelada. Nada foi adicionado.");
        el.valorDesp.focus();
    });

    el.inputNome.value = estado.nomeViagem;
    el.inputOrcamento.value = String(estado.orcamento);
    atualizarAplicacao();
}

iniciar();
