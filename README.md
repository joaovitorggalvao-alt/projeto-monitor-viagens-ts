# Monitor de Gastos de Viagem

Projeto de faculdade (frontend) que controla o orçamento de uma viagem: cadastre categorias com limite, lance despesas, filtre a lista por categoria e acompanhe total, média, saldo e a situação de cada categoria.

**Tecnologias:** HTML5, Tailwind CSS v4, TypeScript (strict) e Docker.

## Como executar

### Com Docker
```bash
docker compose up --build
```
Acesse http://localhost:8080. O build compila o TypeScript e o CSS automaticamente.

### Localmente (Node 22+)
```bash
npm install
npm run build        # compila src/ts -> src/js e gera src/output.css
```
Depois sirva a pasta `src/` com o Live Server do VS Code ("Go Live") ou outro servidor HTTP. Abrir o `index.html` direto pelo arquivo (`file://`) **não funciona**, pois o navegador bloqueia módulos ES.

Durante o desenvolvimento: `npm run watch:ts` e `npm run watch:css` em dois terminais.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run check` | Verifica os tipos (código e testes) sem gerar arquivos |
| `npm test` | Compila e roda os testes automatizados (`node:test`) |
| `npm run build` | Compila o TypeScript e gera o CSS minificado |

## Estrutura

```
src/
  index.html        página (HTML semântico + Tailwind)
  input.css         entrada do Tailwind, fontes e tema
  ts/tipos.ts       interfaces e tipos (Despesa, Categoria, Situacao...)
  ts/dominio.ts     regras: cálculos, validações, atualização de estado (sem DOM)
  ts/main.ts        DOM: eventos, renderização e mensagens
  js/               gerado pelo tsc (não editar, ignorado no git)
tests/dominio.test.ts   testes das regras
```

## Modelagem

- `interface Despesa { readonly id; categoria; descricao; valor; pago; observacao? }` — `id` é `readonly` e `observacao` é opcional.
- `type Situacao = "dentro" | "proximo" | "acima"` — classificação de categorias e do saldo.
- Arrays tipados: `Categoria[]` e `Despesa[]` no `EstadoApp`, com 6 categorias e 10 despesas iniciais.
- Validações retornam uma união discriminada (`{ ok: true, dados } | { ok: false, campo, erro }`), então o TypeScript obriga a tratar o erro antes de usar os dados.
- Valores que podem não existir (`buscarCategoria` devolve `Categoria | undefined`, elementos do DOM, `despesaPendente: NovaDespesa | null`) são tratados com verificações explícitas. Não há `any`.

## Regras de negócio

**Classificação da categoria** (total das despesas × limite):
- `acima`: valor > limite
- `proximo`: valor ≥ 80% do limite
- `dentro`: abaixo de 80%

**Classificação do saldo:** `acima` se saldo < 0 ("Orçamento estourado"), `proximo` se saldo < 10% do orçamento ("Saldo baixo"), senão `dentro`.

**Regra para despesa acima do saldo (decisão da dupla):** a despesa **não é recusada**, mas exige **confirmação explícita**. Se `valor > saldo`, o app exibe um aviso com o valor e o saldo e dois botões: *Adicionar mesmo assim* ou *Cancelar*. Nada é adicionado até o usuário decidir. Se confirmar, o saldo pode ficar negativo e o selo vira "Orçamento estourado". Despesa igual ao saldo é aceita sem aviso.

**Validações:** categoria obrigatória; descrição obrigatória (máx. 60); valor numérico, maior que 0 e até R$ 1.000.000; observação opcional (máx. 100); orçamento > 0 e até R$ 100.000.000; nome de categoria único (sem diferenciar maiúsculas) e limite > 0. Remover uma categoria remove também as suas despesas.

## Acessibilidade e segurança

- Todos os campos têm `label` associado; formulários usam `novalidate` com validação própria.
- Mensagens usam `role="alert"` (erro/aviso) ou `role="status"` (sucesso/info) com `aria-live`; campo inválido recebe `aria-invalid` e foco.
- Tudo funciona pelo teclado (Tab, Enter, Espaço); ao pedir confirmação o foco vai para *Cancelar*.
- O DOM é atualizado só com `textContent`/`createElement` — nenhum `innerHTML`, então nomes como `<b>x</b>` aparecem como texto.

## Testes

**Automatizados** (`npm test`, 12 testes): classificação nos limites (639/640/800/800,01), saldo, formatação, validações (vazio, número inválido, zero, negativo, acima do máximo), despesa válida atualizando saldo e classificação, regra `ultrapassaSaldo`, filtro, remoções e dados iniciais (R$ 4.900,00 gasto, 2 categorias acima, saldo R$ 100,00).

**Manuais (checklist):**
1. Enviar o formulário de despesa vazio → erro e foco na categoria.
2. Valor `-3` ou `abc` → erro no valor.
3. Valor R$ 500 com saldo R$ 100 → aviso; *Cancelar* não altera nada; *Adicionar mesmo assim* atualiza saldo (negativo) e selo.
4. Despesa de R$ 20 → mensagem de sucesso, saldo e barra da categoria atualizados.
5. Filtrar por categoria → lista e contagem mudam; categoria sem despesas → mensagem de vazio.
6. Usar só o teclado do início ao fim.
7. Larguras 375, 820 e 1366 px sem rolagem horizontal; console sem erros.

## Autor

João Vitor Galvão
