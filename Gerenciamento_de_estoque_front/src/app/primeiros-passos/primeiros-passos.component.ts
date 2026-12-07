import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';

import { CategoriaService } from '../services/categoria.service';
import { ProdutoService } from '../services/produto.service';
import { ConsumidorService } from '../services/consumidor.service';
import { PedidoVendaService } from '../services/pedido-venda.service';
import { Produto } from '../models/produto.model';
import { Consumer } from '../models/consumer.model';
import { Categoria } from '../models/categoria.model';
import { PrimeirosPassosService, ProgressoPrimeirosPassos } from './primeiros-passos.service';

export type TarefaId = 'produto' | 'cliente' | 'venda';
type Tela = 'inicio' | 'pergunta' | 'conferir' | 'feito' | 'fim';
type TipoCampo = 'texto' | 'dinheiro' | 'inteiro' | 'cpf' | 'categoria' | 'escolha-produto' | 'escolha-cliente' | 'pagamento';

interface Pergunta {
  campo: string;
  titulo: string;
  ajuda: string;
  tipo: TipoCampo;
  placeholder?: string;
  exemplos?: string[];
  opcional?: boolean;
}

interface Tarefa {
  id: TarefaId;
  titulo: string;
  resumo: string;
  icone: string;
  perguntas: Pergunta[];
}

export const FORMAS_PAGAMENTO_GUIA = [
  { value: 'DINHEIRO', label: 'Dinheiro', icone: 'fa-money-bill-wave' },
  { value: 'PIX', label: 'PIX', icone: 'fa-qrcode' },
  { value: 'CARTAO_DEBITO', label: 'Cartão de débito', icone: 'fa-credit-card' },
  { value: 'CARTAO_CREDITO', label: 'Cartão de crédito', icone: 'fa-credit-card' },
];

const SUGESTOES_CATEGORIA = ['Bebidas', 'Alimentos', 'Roupas', 'Ferramentas', 'Limpeza', 'Diversos'];

/**
 * Guia de primeiros passos: leva a pessoa, uma pergunta por vez, a cadastrar
 * o primeiro produto, o primeiro cliente e a fazer a primeira venda — tudo de verdade.
 */
@Component({
  selector: 'app-primeiros-passos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './primeiros-passos.component.html',
  styleUrls: ['./primeiros-passos.component.scss'],
})
export class PrimeirosPassosComponent implements OnInit {
  @ViewChild('campo') campoRef?: ElementRef<HTMLInputElement>;

  readonly tarefas: Tarefa[] = [
    {
      id: 'produto',
      titulo: 'Cadastrar seu primeiro produto',
      resumo: 'O que você vende e quanto tem guardado.',
      icone: 'fa-box-open',
      perguntas: [
        {
          campo: 'nome',
          titulo: 'Qual é o nome do produto?',
          ajuda: 'Escreva do jeito que você chama ele no dia a dia.',
          tipo: 'texto',
          placeholder: 'Ex.: Coca-Cola 2 litros',
          exemplos: ['Coca-Cola 2 litros', 'Camiseta branca M', 'Arroz 5 kg'],
        },
        {
          campo: 'categoria',
          titulo: 'Em que grupo ele fica?',
          ajuda: 'Grupos (categorias) ajudam a achar os produtos e a ver os relatórios. Toque em um ou escreva outro.',
          tipo: 'categoria',
          placeholder: 'Ex.: Bebidas',
        },
        {
          campo: 'preco',
          titulo: 'Por quanto você vende uma unidade?',
          ajuda: 'É o preço que o cliente paga. Use vírgula para os centavos.',
          tipo: 'dinheiro',
          placeholder: '0,00',
        },
        {
          campo: 'quantidade',
          titulo: 'Quantos você tem hoje?',
          ajuda: 'Conte o que tem na prateleira ou no depósito agora. A cada venda o sistema desconta sozinho.',
          tipo: 'inteiro',
          placeholder: 'Ex.: 10',
        },
        {
          campo: 'minimo',
          titulo: 'Quer um aviso quando sobrar quantos?',
          ajuda: 'Quando o estoque chegar nesse número, o sistema mostra um alerta para você comprar mais. Já sugerimos um valor.',
          tipo: 'inteiro',
          placeholder: 'Ex.: 2',
        },
      ],
    },
    {
      id: 'cliente',
      titulo: 'Cadastrar seu primeiro cliente',
      resumo: 'Quem compra de você.',
      icone: 'fa-user-plus',
      perguntas: [
        {
          campo: 'nome',
          titulo: 'Qual é o nome do cliente?',
          ajuda: 'Pode ser um cliente de verdade ou você mesmo, só para aprender.',
          tipo: 'texto',
          placeholder: 'Ex.: Maria da Silva',
        },
        {
          campo: 'cpf',
          titulo: 'Qual é o CPF dele?',
          ajuda: 'Só os 11 números. O CPF evita cadastrar a mesma pessoa duas vezes.',
          tipo: 'cpf',
          placeholder: '000.000.000-00',
        },
        {
          campo: 'endereco',
          titulo: 'Onde ele mora?',
          ajuda: 'Serve para entregas. Se não precisar, toque em "Pular".',
          tipo: 'texto',
          placeholder: 'Rua, número, bairro e cidade',
          opcional: true,
        },
      ],
    },
    {
      id: 'venda',
      titulo: 'Fazer sua primeira venda',
      resumo: 'E ver o estoque baixar sozinho.',
      icone: 'fa-cash-register',
      perguntas: [
        {
          campo: 'produto',
          titulo: 'O que foi vendido?',
          ajuda: 'Toque no produto. Embaixo do nome aparece quantos tem em estoque.',
          tipo: 'escolha-produto',
        },
        {
          campo: 'cliente',
          titulo: 'Para quem você vendeu?',
          ajuda: 'Toque no cliente que comprou.',
          tipo: 'escolha-cliente',
        },
        {
          campo: 'quantidade',
          titulo: 'Quantas unidades?',
          ajuda: 'Use os botões − e + ou digite o número.',
          tipo: 'inteiro',
        },
        {
          campo: 'pagamento',
          titulo: 'Como o cliente pagou?',
          ajuda: 'Toque na forma de pagamento.',
          tipo: 'pagamento',
        },
      ],
    },
  ];

  readonly formasPagamento = FORMAS_PAGAMENTO_GUIA;

  tela: Tela = 'inicio';
  tarefaAtual: Tarefa = this.tarefas[0];
  indice = 0;
  respostas: Record<string, any> = {};
  erro = '';
  salvando = false;
  carregando = true;
  mensagemFeito = '';
  detalheFeito = '';

  progresso: ProgressoPrimeirosPassos = { produtos: 0, clientes: 0, vendas: 0 };
  categorias: Categoria[] = [];
  produtos: Produto[] = [];
  clientes: Consumer[] = [];

  /** Ids criados aqui, para já deixar selecionados na venda. */
  private produtoCriadoId?: number;
  private clienteCriadoId?: number;

  constructor(
    private guia: PrimeirosPassosService,
    private categoriaService: CategoriaService,
    private produtoService: ProdutoService,
    private consumidorService: ConsumidorService,
    private pedidoVendaService: PedidoVendaService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.atualizarProgresso();
  }

  // ---------- Navegação ----------

  get pergunta(): Pergunta {
    return this.tarefaAtual.perguntas[this.indice];
  }

  get numeroTarefa(): number {
    return this.tarefas.indexOf(this.tarefaAtual) + 1;
  }

  get percentual(): number {
    const total = this.tarefaAtual.perguntas.length + 1; // + conferir
    const passo = this.tela === 'conferir' || this.tela === 'feito' ? total : this.indice;
    return Math.round((passo / total) * 100);
  }

  feita(id: TarefaId): boolean {
    if (id === 'produto') return this.progresso.produtos > 0;
    if (id === 'cliente') return this.progresso.clientes > 0;
    return this.progresso.vendas > 0;
  }

  /** A venda só faz sentido depois de ter produto e cliente. */
  bloqueada(id: TarefaId): boolean {
    return id === 'venda' && (!this.feita('produto') || !this.feita('cliente'));
  }

  get totalFeitas(): number {
    return PrimeirosPassosService.feitas(this.progresso);
  }

  get proximaTarefa(): Tarefa | undefined {
    return this.tarefas.find((t) => !this.feita(t.id));
  }

  comecar(): void {
    const t = this.proximaTarefa;
    if (t) this.abrirTarefa(t);
    else this.tela = 'fim';
  }

  abrirTarefa(t: Tarefa): void {
    if (this.bloqueada(t.id)) return;
    this.tarefaAtual = t;
    this.indice = 0;
    this.respostas = {};
    this.erro = '';
    this.tela = 'pergunta';
    if (t.id === 'produto') this.carregarCategorias();
    if (t.id === 'venda') this.carregarParaVenda();
    this.focar();
  }

  ok(): void {
    this.erro = this.validar();
    if (this.erro) {
      this.focar();
      return;
    }
    this.aoResponder();
    if (this.indice < this.tarefaAtual.perguntas.length - 1) {
      this.indice++;
      this.focar();
    } else {
      this.tela = 'conferir';
    }
  }

  pular(): void {
    this.respostas[this.pergunta.campo] = '';
    this.erro = '';
    if (this.indice < this.tarefaAtual.perguntas.length - 1) {
      this.indice++;
      this.focar();
    } else {
      this.tela = 'conferir';
    }
  }

  voltar(): void {
    this.erro = '';
    if (this.tela === 'conferir') {
      this.tela = 'pergunta';
      this.indice = this.tarefaAtual.perguntas.length - 1;
      this.focar();
    } else if (this.indice > 0) {
      this.indice--;
      this.focar();
    } else {
      this.tela = 'inicio';
    }
  }

  /** Volta a uma pergunta a partir da tela "Confira". */
  corrigir(campo: string): void {
    const i = this.tarefaAtual.perguntas.findIndex((p) => p.campo === campo);
    if (i < 0) return;
    this.indice = i;
    this.tela = 'pergunta';
    this.focar();
  }

  continuarDepoisDeFeito(): void {
    const t = this.proximaTarefa;
    if (t && !this.bloqueada(t.id)) this.abrirTarefa(t);
    else if (!t) this.tela = 'fim';
    else this.tela = 'inicio';
  }

  agoraNao(): void {
    this.guia.adiarNestaSessao();
    this.router.navigate(['/dashboard/inicio']);
  }

  naoMostrarMais(): void {
    this.guia.dispensar();
    this.router.navigate(['/dashboard/inicio']);
  }

  irParaInicio(): void {
    this.guia.dispensar();
    this.router.navigate(['/dashboard/inicio']);
  }

  // ---------- Respostas ----------

  escolherExemplo(valor: string): void {
    this.respostas[this.pergunta.campo] = valor;
    this.erro = '';
  }

  escolherCategoria(c: { id?: number; nome: string }): void {
    this.respostas['categoria'] = c.nome;
    this.erro = '';
  }

  categoriaSelecionada(nome: string): boolean {
    return (this.respostas['categoria'] || '').trim().toLowerCase() === nome.toLowerCase();
  }

  get opcoesCategoria(): { id?: number; nome: string }[] {
    const existentes = this.categorias.map((c) => ({ id: c.id, nome: c.nome }));
    const nomes = new Set(existentes.map((c) => c.nome.toLowerCase()));
    const sugestoes = existentes.length >= 6 ? [] : SUGESTOES_CATEGORIA.filter((s) => !nomes.has(s.toLowerCase()));
    return [...existentes, ...sugestoes.map((nome) => ({ nome }))];
  }

  porNome(_: number, c: { nome: string }): string {
    return c.nome;
  }

  escolherProduto(p: Produto): void {
    this.respostas['produto'] = p.id;
    this.erro = '';
  }

  escolherCliente(c: Consumer): void {
    this.respostas['cliente'] = c.id;
    this.erro = '';
  }

  escolherPagamento(valor: string): void {
    this.respostas['pagamento'] = valor;
    this.erro = '';
    this.ok();
  }

  mudarQuantidade(delta: number): void {
    const atual = parseInt(this.respostas['quantidade'], 10) || 0;
    const max = this.estoqueDisponivel;
    let novo = Math.max(1, atual + delta);
    if (max > 0) novo = Math.min(novo, max);
    this.respostas['quantidade'] = String(novo);
    this.erro = '';
  }

  formatarCpf(): void {
    const n = String(this.respostas['cpf'] || '').replace(/\D/g, '').slice(0, 11);
    let f = n;
    if (n.length > 9) f = `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9)}`;
    else if (n.length > 6) f = `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
    else if (n.length > 3) f = `${n.slice(0, 3)}.${n.slice(3)}`;
    this.respostas['cpf'] = f;
  }

  get produtoEscolhido(): Produto | undefined {
    return this.produtos.find((p) => p.id === this.respostas['produto']);
  }

  get clienteEscolhido(): Consumer | undefined {
    return this.clientes.find((c) => c.id === this.respostas['cliente']);
  }

  get estoqueDisponivel(): number {
    return this.produtoEscolhido?.quantidade ?? 0;
  }

  get pagamentoEscolhido(): string {
    return this.formasPagamento.find((f) => f.value === this.respostas['pagamento'])?.label ?? '';
  }

  get totalVenda(): number {
    const qtd = parseInt(this.respostas['quantidade'], 10) || 0;
    return qtd * (Number(this.produtoEscolhido?.preco) || 0);
  }

  get precoNumero(): number {
    return lerDinheiro(this.respostas['preco']);
  }

  /** Ajustes automáticos ao avançar (ex.: sugerir o mínimo a partir da quantidade). */
  private aoResponder(): void {
    const t = this.tarefaAtual.id;
    const campo = this.pergunta.campo;
    if (t === 'produto' && campo === 'quantidade' && !this.respostas['minimo']) {
      const qtd = parseInt(this.respostas['quantidade'], 10) || 0;
      this.respostas['minimo'] = String(Math.max(1, Math.round(qtd * 0.2)));
    }
    if (t === 'venda' && campo === 'cliente' && !this.respostas['quantidade']) {
      this.respostas['quantidade'] = '1';
    }
    if (t === 'venda' && campo === 'produto') {
      const qtd = parseInt(this.respostas['quantidade'], 10) || 0;
      if (qtd > this.estoqueDisponivel) this.respostas['quantidade'] = String(Math.max(1, this.estoqueDisponivel));
    }
  }

  private validar(): string {
    const p = this.pergunta;
    const v = this.respostas[p.campo];
    const texto = String(v ?? '').trim();
    if (p.opcional && !texto) return '';

    switch (p.tipo) {
      case 'texto':
        if (!texto) return 'Escreva aqui para continuar.';
        if (this.tarefaAtual.id === 'cliente' && texto.length < 2) return 'O nome precisa ter pelo menos 2 letras.';
        if (texto.length > 100) return 'Está muito comprido. Use até 100 letras.';
        return '';
      case 'categoria':
        if (texto.length < 3) return 'Escolha um grupo ou escreva um nome com pelo menos 3 letras.';
        if (texto.length > 50) return 'Use até 50 letras.';
        return '';
      case 'dinheiro': {
        const n = lerDinheiro(v);
        if (!texto) return 'Digite o preço. Ex.: 9,90';
        if (!(n > 0)) return 'O preço precisa ser maior que zero. Ex.: 9,90';
        return '';
      }
      case 'inteiro': {
        if (!/^\d+$/.test(texto)) return 'Digite só números inteiros. Ex.: 10';
        const n = parseInt(texto, 10);
        if (this.tarefaAtual.id === 'produto' && p.campo === 'quantidade' && n < 1) {
          return 'Coloque pelo menos 1 para poder fazer a venda de teste depois.';
        }
        if (this.tarefaAtual.id === 'venda') {
          if (n < 1) return 'Venda pelo menos 1 unidade.';
          if (n > this.estoqueDisponivel) return `Só tem ${this.estoqueDisponivel} em estoque.`;
        }
        return '';
      }
      case 'cpf':
        if (texto.replace(/\D/g, '').length !== 11) return 'O CPF tem 11 números. Confira e tente de novo.';
        return '';
      case 'escolha-produto':
        if (!v) return 'Toque em um produto.';
        if (this.estoqueDisponivel < 1) return 'Esse produto está sem estoque. Escolha outro.';
        return '';
      case 'escolha-cliente':
        return v ? '' : 'Toque em um cliente.';
      case 'pagamento':
        return v ? '' : 'Toque na forma de pagamento.';
    }
  }

  // ---------- Salvar ----------

  salvar(): void {
    if (this.salvando) return;
    this.erro = '';
    this.salvando = true;
    const acao =
      this.tarefaAtual.id === 'produto'
        ? this.salvarProduto()
        : this.tarefaAtual.id === 'cliente'
          ? this.salvarCliente()
          : this.salvarVenda();
    acao.subscribe({
      next: () => {
        this.salvando = false;
        this.tela = 'feito';
        this.atualizarProgresso();
      },
      error: (err) => {
        this.salvando = false;
        this.erro = mensagemDeErro(err);
      },
    });
  }

  private salvarProduto(): Observable<unknown> {
    const nomeCategoria = String(this.respostas['categoria']).trim();
    const existente = this.categorias.find((c) => c.nome.toLowerCase() === nomeCategoria.toLowerCase());
    const categoria$: Observable<{ id: number }> = existente
      ? of(existente)
      : this.categoriaService.criarCategoria(nomeCategoria);
    const nome = String(this.respostas['nome']).trim();
    const quantidade = parseInt(this.respostas['quantidade'], 10) || 0;
    return categoria$.pipe(
      switchMap((cat) =>
        this.produtoService.criarProduto({
          nome,
          descricao: nome,
          preco: this.precoNumero,
          quantidade,
          quantidadeMinima: parseInt(this.respostas['minimo'], 10) || 0,
          categoriaId: cat.id,
        } as Produto),
      ),
      switchMap((p) => {
        this.produtoCriadoId = p?.id;
        this.mensagemFeito = 'Produto cadastrado!';
        this.detalheFeito =
          `"${nome}" já está no menu Produtos, com ${quantidade} em estoque. ` +
          'Quando chegar mais mercadoria, é lá que você toca em "Entrada".';
        return of(p);
      }),
    );
  }

  private salvarCliente(): Observable<unknown> {
    const nome = String(this.respostas['nome']).trim();
    return this.consumidorService
      .criarConsumidor({
        nome,
        cpf: String(this.respostas['cpf']).replace(/\D/g, ''),
        endereco: String(this.respostas['endereco'] || '').trim() || null,
      })
      .pipe(
        switchMap((c) => {
          this.clienteCriadoId = c?.id;
          this.mensagemFeito = 'Cliente cadastrado!';
          this.detalheFeito = `${nome} já está no menu Clientes. Agora dá para vender para ele.`;
          return of(c);
        }),
      );
  }

  private salvarVenda(): Observable<unknown> {
    const produto = this.produtoEscolhido!;
    const qtd = parseInt(this.respostas['quantidade'], 10) || 0;
    const antes = produto.quantidade ?? 0;
    return this.pedidoVendaService
      .criar({
        tipoPedido: 'VENDA',
        consumidorId: this.respostas['cliente'],
        formaPagamento: this.respostas['pagamento'],
        condicaoPagamento: 'A_VISTA',
        confirmar: true,
        itens: [{ produtoId: produto.id, quantidade: qtd, precoUnitario: Number(produto.preco) }],
      })
      .pipe(
        switchMap((v) => {
          this.mensagemFeito = 'Venda registrada!';
          this.detalheFeito =
            `Repare: o estoque de "${produto.nome}" baixou sozinho de ${antes} para ${antes - qtd}. ` +
            'Todas as vendas ficam no menu Vendas.';
          return of(v);
        }),
      );
  }

  // ---------- Dados ----------

  private atualizarProgresso(): void {
    this.guia.progresso().subscribe((p) => {
      this.progresso = p;
      this.carregando = false;
    });
  }

  private carregarCategorias(): void {
    this.categoriaService.listarCategorias(0, 50).subscribe({
      next: (r) => (this.categorias = r.content ?? []),
      error: () => (this.categorias = []),
    });
  }

  private carregarParaVenda(): void {
    this.produtoService.listarProdutos(0, 50).subscribe({
      next: (r) => {
        this.produtos = (r.content ?? []).map((d) => Produto.fromDto(d));
        if (this.respostas['produto'] === undefined) {
          const sugerido =
            this.produtos.find((p) => p.id === this.produtoCriadoId) ?? this.produtos.find((p) => p.quantidade > 0);
          if (sugerido) this.respostas['produto'] = sugerido.id;
        }
      },
      error: () => (this.produtos = []),
    });
    this.consumidorService.listarConsumidores(0, 50).subscribe({
      next: (lista) => {
        this.clientes = lista ?? [];
        if (this.respostas['cliente'] === undefined) {
          const sugerido = this.clientes.find((c) => c.id === this.clienteCriadoId) ?? this.clientes[0];
          if (sugerido) this.respostas['cliente'] = sugerido.id;
        }
      },
      error: () => (this.clientes = []),
    });
  }

  private focar(): void {
    setTimeout(() => this.campoRef?.nativeElement.focus(), 60);
  }
}

/** Aceita "10", "10,5", "1.234,56" e "R$ 9,90". */
export function lerDinheiro(valor: unknown): number {
  let s = String(valor ?? '').replace(/[R$\s]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

function mensagemDeErro(err: any): string {
  const corpo = err?.error;
  if (Array.isArray(corpo?.details) && corpo.details.length) return corpo.details.join(' · ');
  if (typeof corpo?.error === 'string') return corpo.error;
  if (typeof corpo?.message === 'string') return corpo.message;
  if (typeof err?.message === 'string' && err.message) return `${err.message} Tente de novo.`;
  return 'Não deu para salvar. Confira sua internet e tente de novo.';
}
