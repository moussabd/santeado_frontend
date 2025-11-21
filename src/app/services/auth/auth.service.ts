import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, BehaviorSubject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuthRequest } from '../../interfaces/auth.request';
import { AuthResponse } from '../../interfaces/auth.response';
import { User } from '../../interfaces/user';
import { RegisterRequest } from '../../interfaces/register.request';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:10001/api/auth'; 
  
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {
    this.loadUserFromStorage();
  }

  login(req: AuthRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, req).pipe(
      tap(response => {
        this.saveToken(response.token, response.user.role, true);
        this.saveUser(response.user);
        this.currentUserSubject.next(response.user);
      })
    );
  }

  register(req: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, req).pipe(
      tap(response => {
        this.saveToken(response.token, response.user.role, true);
        this.saveUser(response.user);
        this.currentUserSubject.next(response.user);
      })
    );
  }

  saveToken(token: string, role: string, fromLogin: boolean = false): void {
    localStorage.setItem('jwt', token);
    localStorage.setItem('role', role);

    if (fromLogin) {
      localStorage.setItem('hasLoggedInOnce', 'true');
    }
  }

  getToken(): string | null {
    return localStorage.getItem('jwt');
  }

  getRole(): string | null {
    return localStorage.getItem('role');
  }

  // === MÉTHODES POUR LES GUARDS ===
  
  isLoggedIn(): boolean {
    const token = this.getToken();
    const hasLoggedInOnce = localStorage.getItem('hasLoggedInOnce') === 'true';
    return !!token && hasLoggedInOnce;
  }

  isAuthenticated(): boolean {
    return this.isLoggedIn();
  }

  isAdmin(): boolean {
    const role = this.getRole();
    return role === 'ADMIN';
  }

  isPatient(): boolean {
    const role = this.getRole();
    return role === 'PATIENT';
  }

  isProSante(): boolean {
    const role = this.getRole();
    return role === 'PRO_SANTE';
  }

  hasAnyRole(roles: string[]): boolean {
    const userRole = this.getRole();
    return roles.includes(userRole || '');
  }

  getCurrentUserRole(): string | null {
    return this.getRole();
  }

  // === GESTION DE L'UTILISATEUR ===

  logout(): void {
    localStorage.removeItem('jwt');
    localStorage.removeItem('role');
    localStorage.removeItem('user');
    localStorage.removeItem('hasLoggedInOnce');
    this.currentUserSubject.next(null);
  }

  saveUser(user: any): void {
    localStorage.setItem('user', JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  getUser(): any {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  }

  getCurrentUser(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/me`).pipe(
      tap(user => {
        this.saveUser(user);
        this.currentUserSubject.next(user);
      })
    );
  }

  private loadUserFromStorage(): void {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      this.currentUserSubject.next(JSON.parse(userStr));
    }
  }

  // === VÉRIFICATION DU TOKEN ===

  isTokenExpired(): boolean {
    const token = this.getToken();
    if (!token) return true;

    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      const exp = payload.exp * 1000; // Convertir en millisecondes
      return Date.now() >= exp;
    } catch (error) {
      return true;
    }
  }

  // === RAFRAÎCHISSEMENT ===

  refreshUser(): void {
    this.getCurrentUser().subscribe();
  }
}