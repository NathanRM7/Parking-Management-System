import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DataProvider } from '../data/data-provider';
import { LoginRequest, LoginResponse } from '../models';

export abstract class AuthGateway {
  abstract login(request: LoginRequest): Observable<LoginResponse>;
  abstract logout(): Observable<void>;
  /** Confirms a restored session with the server; null when there is no server to ask. */
  abstract current(): Observable<LoginResponse | null>;
  /** Trades the refresh cookie for new tokens. */
  abstract refresh(): Observable<LoginResponse>;
}

/** Checks credentials against users.json. */
@Injectable()
export class MockAuthGateway extends AuthGateway {
  private readonly provider = inject(DataProvider);

  login({ username, password }: LoginRequest): Observable<LoginResponse> {
    const name = username.trim().toLowerCase();
    return this.provider.list('users').pipe(
      map((users) => {
        const match = users.find(
          (u) => u.username.toLowerCase() === name && u.password === password,
        );
        if (!match) throw new Error('Invalid username or password.');
        if (match.status !== 'ACTIVE') throw new Error('This account is deactivated.');
        const { password: _, ...user } = match;
        return { user };
      }),
    );
  }

  logout(): Observable<void> {
    return of(undefined);
  }

  current(): Observable<LoginResponse | null> {
    return of(null);
  }

  refresh(): Observable<LoginResponse> {
    return throwError(() => new Error('Mock sessions do not expire.'));
  }
}

@Injectable()
export class HttpAuthGateway extends AuthGateway {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.url('login'), request);
  }

  logout(): Observable<void> {
    return this.http.post<void>(this.url('logout'), null);
  }

  current(): Observable<LoginResponse | null> {
    return this.http.get<LoginResponse>(this.url('me'));
  }

  refresh(): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.url('refresh'), null);
  }

  private url(action: string): string {
    return `${environment.apiBaseUrl}/auth/${action}`;
  }
}
