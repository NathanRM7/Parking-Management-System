import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthGateway, HttpAuthGateway } from '../auth/auth-gateway';
import { environment } from '../../../environments/environment';
import { DataProvider } from '../data/data-provider';
import { HttpDataProvider } from '../data/http-data-provider';
import { errorInterceptor, sessionInterceptor } from './api.interceptors';

describe('API interceptors', () => {
  let http: HttpClient;
  let server: HttpTestingController;
  const unauthorized = { status: 401, statusText: 'Unauthorized' };
  const refreshUrl = (url: string) => url.endsWith('/auth/refresh');
  const user = { id: 'u', role: 'ADMIN', status: 'ACTIVE' };

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([errorInterceptor, sessionInterceptor])),
        provideHttpClientTesting(),
        { provide: DataProvider, useClass: HttpDataProvider },
        { provide: AuthGateway, useClass: HttpAuthGateway },
      ],
    });
    http = TestBed.inject(HttpClient);
    server = TestBed.inject(HttpTestingController);
  });

  it('refreshes once for parallel 401s and repeats both requests', () => {
    const results: unknown[] = [];
    http.get(`${environment.apiBaseUrl}/tenants`).subscribe((r) => results.push(r));
    http.get(`${environment.apiBaseUrl}/users`).subscribe((r) => results.push(r));
    server.match((r) => !refreshUrl(r.url)).forEach((r) => r.flush(null, unauthorized));

    server.expectOne((r) => refreshUrl(r.url)).flush({ user });
    const retried = server.match((r) => !refreshUrl(r.url));
    retried.forEach((r) => r.flush([]));

    expect(retried.length).toBe(2);
    expect(results.length).toBe(2);
    server.verify();
  });

  it('signs out when the refresh fails', () => {
    let failed = false;
    http.get(`${environment.apiBaseUrl}/tenants`).subscribe({ error: () => (failed = true) });
    server.expectOne((r) => r.url.endsWith('/tenants')).flush(null, unauthorized);
    server.expectOne((r) => refreshUrl(r.url)).flush(null, unauthorized);
    server.expectOne((r) => r.url.endsWith('/auth/logout')).flush(null);

    expect(failed).toBe(true);
    server.verify();
  });

  it("passes the API's message to the caller", () => {
    let message = '';
    http
      .post(`${environment.apiBaseUrl}/tenants`, {})
      .subscribe({ error: (e: Error) => (message = e.message) });
    server
      .expectOne((r) => r.url.endsWith('/tenants'))
      .flush(
        { title: 'Tenant code "X" is already in use.' },
        { status: 409, statusText: 'Conflict' },
      );

    expect(message).toBe('Tenant code "X" is already in use.');
    server.verify();
  });
});
