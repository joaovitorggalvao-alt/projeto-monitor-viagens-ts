import assert from "node:assert/strict";
import test from "node:test";

import {
    adicionarCategoria,
    adicionarDespesa,
    alternarPagamento,
    calcularResumo,
    classificarCategoria,
    classificarSaldo,
    converterParaNumero,
    criarEstadoInicial,
    definirFiltro,
    filtrarPorCategoria,
    formatarMoeda,
    removerCategoria,
    removerDespesa,
    totalDaCategoria,
    traduzirSituacao,
    ultrapassaSaldo,
    validarCategoria,
    validarDespesa,
    validarOrcamento,
} from "../src/ts/dominio.js";
import type { EntradaDespesa } from "../src/ts/tipos.js";

const semEspacoEspecial = (texto: string): string => texto.replace(/ /g, " ");

const entradaValida: EntradaDespesa = {
    categoria: "alimentacao",
    descricao: "Jantar",
    valor: "50",
    observacao: "",
    pago: false,
};

test("estado inicial: resumo bate com o projeto", () => {
    const resumo = calcularResumo(criarEstadoInicial());
    assert.equal(resumo.totalGasto, 4900);
    assert.equal(Math.round(resumo.media * 100) / 100, 816.67);
    assert.equal(resumo.categoriasAcima, 2);
    assert.equal(resumo.saldo, 100);
    assert.equal(resumo.totalPago, 2510);
    assert.equal(resumo.totalAPagar, 2390);
    assert.equal(resumo.situacaoSaldo, "proximo");
});

test("classificarCategoria usa os limites 80% e 100%", () => {
    assert.equal(classificarCategoria(639, 800), "dentro");
    assert.equal(classificarCategoria(640, 800), "proximo");
    assert.equal(classificarCategoria(800, 800), "proximo");
    assert.equal(classificarCategoria(800.01, 800), "acima");
});

test("classificarSaldo e traduzirSituacao", () => {
    assert.equal(classificarSaldo(5000, -1), "acima");
    assert.equal(classificarSaldo(5000, 499), "proximo");
    assert.equal(classificarSaldo(5000, 500), "dentro");
    assert.equal(traduzirSituacao("proximo"), "Próximo do limite");
});

test("formatarMoeda e converterParaNumero", () => {
    assert.equal(semEspacoEspecial(formatarMoeda(4900)), "R$ 4.900,00");
    assert.equal(converterParaNumero("12,5"), 12.5);
    assert.equal(converterParaNumero("  "), null);
    assert.equal(converterParaNumero("abc"), null);
});

test("validarDespesa aceita uma despesa válida e monta o objeto", () => {
    const resultado = validarDespesa(
        { ...entradaValida, descricao: "  Jantar  ", valor: "50,5", observacao: " com vinho ", pago: true },
        criarEstadoInicial().categorias,
    );
    assert.equal(resultado.ok, true);
    if (resultado.ok) {
        assert.deepEqual(resultado.dados, {
            categoria: "alimentacao",
            descricao: "Jantar",
            valor: 50.5,
            pago: true,
            observacao: "com vinho",
        });
    }
});

test("validarDespesa recusa campos vazios, números inválidos e limites", () => {
    const categorias = criarEstadoInicial().categorias;
    const casos: Array<[Partial<EntradaDespesa>, string]> = [
        [{ categoria: "" }, "categoria"],
        [{ categoria: "inexistente" }, "categoria"],
        [{ descricao: "   " }, "descricao"],
        [{ descricao: "x".repeat(61) }, "descricao"],
        [{ valor: "" }, "valor"],
        [{ valor: "abc" }, "valor"],
        [{ valor: "0" }, "valor"],
        [{ valor: "-5" }, "valor"],
        [{ valor: "1000001" }, "valor"],
        [{ observacao: "x".repeat(101) }, "observacao"],
    ];
    for (const [alteracao, campoEsperado] of casos) {
        const resultado = validarDespesa({ ...entradaValida, ...alteracao }, categorias);
        assert.equal(resultado.ok, false, JSON.stringify(alteracao));
        if (!resultado.ok) {
            assert.equal(resultado.campo, campoEsperado);
        }
    }
    assert.equal(validarDespesa(entradaValida, []).ok, false);
});

test("validarCategoria e validarOrcamento", () => {
    const existentes = criarEstadoInicial().categorias;
    assert.equal(validarCategoria("passagens", "100", existentes).ok, false);
    assert.equal(validarCategoria("", "100", existentes).ok, false);
    assert.equal(validarCategoria("Seguro", "0", existentes).ok, false);
    assert.equal(validarCategoria("Seguro", "abc", existentes).ok, false);
    assert.equal(validarCategoria("Seguro", "300", existentes).ok, true);
    assert.equal(validarOrcamento("").ok, false);
    assert.equal(validarOrcamento("-1").ok, false);
    assert.equal(validarOrcamento("6000").ok, true);
});

test("adicionar despesa atualiza saldo e classificação da categoria", () => {
    const inicial = criarEstadoInicial();
    assert.equal(classificarCategoria(totalDaCategoria(inicial.despesas, "alimentacao"), 800), "proximo");

    const atualizado = adicionarDespesa(inicial, {
        categoria: "alimentacao",
        descricao: "Jantar extra",
        valor: 100,
        pago: false,
    });
    assert.equal(atualizado.despesas.length, inicial.despesas.length + 1);
    assert.equal(inicial.despesas.length, 10, "o estado original não pode mudar");
    assert.equal(calcularResumo(atualizado).saldo, 0);
    assert.equal(classificarCategoria(totalDaCategoria(atualizado.despesas, "alimentacao"), 800), "acima");
});

test("regra do saldo: valor maior que o saldo ultrapassa", () => {
    assert.equal(ultrapassaSaldo(100, 100), false);
    assert.equal(ultrapassaSaldo(100.01, 100), true);
    assert.equal(ultrapassaSaldo(1, -50), true);
});

test("filtro por categoria", () => {
    const estado = criarEstadoInicial();
    assert.equal(filtrarPorCategoria(estado.despesas, "todas").length, 10);
    assert.equal(filtrarPorCategoria(estado.despesas, "passagens").length, 2);
    assert.equal(filtrarPorCategoria(estado.despesas, "inexistente").length, 0);
    assert.equal(definirFiltro(estado, "passeios").filtro, "passeios");
});

test("remover despesa, alternar pagamento e remover categoria", () => {
    const estado = criarEstadoInicial();
    assert.equal(removerDespesa(estado, "d1").despesas.length, 9);

    const alternado = alternarPagamento(estado, "d4");
    assert.equal(calcularResumo(alternado).totalPago, 3160);

    const semPasseios = removerCategoria(definirFiltro(estado, "passeios"), "passeios");
    assert.equal(semPasseios.categorias.length, 5);
    assert.equal(semPasseios.despesas.length, 8);
    assert.equal(semPasseios.filtro, "todas");
});

test("adicionar categoria gera id e mantém as existentes", () => {
    const estado = adicionarCategoria(criarEstadoInicial(), { nome: "Seguro", limite: 300 });
    assert.equal(estado.categorias.length, 7);
    const nova = estado.categorias.at(-1);
    assert.equal(nova?.nome, "Seguro");
    assert.ok(nova !== undefined && nova.id.startsWith("cat-"));
});
