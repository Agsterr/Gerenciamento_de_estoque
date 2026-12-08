import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

/** O que a pessoa já fez no sistema (conta o que existe de verdade no banco). */
export interface ProgressoPrimeirosPassos {
  produtos: number;
  clientes: number;
  vendas: number;
}

/**
 * Guia "Primeiros passos": conta o que já foi cadastrado e guarda se a pessoa
 * dispensou o guia. Cada usuário tem a própria marcação neste navegador.
 */
@Injectable({ providedIn: 'root' })
export class PrimeirosPassosService {
  private readonly api = environment.apiUrl;

  constructor(private http: HttpClient, private auth: AuthService) {}

  progresso(): Observable<ProgressoPrimeirosPassos> {
    return forkJoin({
      produtos: this.total('produtos'),
      clientes: this.total('consumidores'),
      vendas: this.total('pedidos-venda'),
    });
  }

  /** Quantas das três tarefas já estão feitas. */
  static feitas(p: ProgressoPrimeirosPassos): number {
    return (p.produtos > 0 ? 1 : 0) + (p.clientes > 0 ? 1 : 0) + (p.vendas > 0 ? 1 : 0);
  }

  /** "Não mostrar mais": some do início para sempre (neste navegador). */
  dispensado(): boolean {
    return localStorage.getItem(this.chave()) === '1';
  }

  dispensar(): void {
    localStorage.setItem(this.chave(), '1');
  }

  reativar(): void {
    localStorage.removeItem(this.chave());
  }

  /** "Agora não": não abre sozinho de novo até a pessoa entrar outra vez. */
  adiadoNestaSessao(): boolean {
    return sessionStorage.getItem(this.chave()) === '1';
  }

  adiarNestaSessao(): void {
    sessionStorage.setItem(this.chave(), '1');
  }

  private chave(): string {
    const usuario = this.auth.getLoggedUser()?.username ?? 'anonimo';
    return `primeiros_passos_dispensado_${usuario}`;
  }

  private total(recurso: string): Observable<number> {
    const params = new HttpParams().set('page', '0').set('size', '1');
    return this.http.get<{ totalElements?: number }>(`${this.api}/${recurso}`, { params }).pipe(
      map((r) => Number(r?.totalElements) || 0),
      catchError(() => of(0)),
    );
  }
}
