import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DataProvider } from '../data/data-provider';
import { LoginRequest, LoginResponse } from '../models';
import { randomCode } from '../utils';

export abstract class AuthGateway {
  abstract login(request: LoginRequest): Observable<LoginResponse>;
}

/** Checks credentials against users.json. The token is a placeholder, not a real JWT. */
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
        return { token: `mock.${randomCode(24)}`, user };
      }),
    );
  }
}

@Injectable()
export class HttpAuthGateway extends AuthGateway {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${environment.apiBaseUrl}/auth/login`, request);
  }
}
