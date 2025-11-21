// services/admin.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { catchError, Observable, throwError } from 'rxjs';

export interface UserRequest{
  id?: number;
  nom: string;
  prenom: string;
  email: string;
  role: 'PATIENT' | 'PRO_SANTE' | 'ADMIN';
  sexe: string;
  enabled: boolean;
  telephone: string;
  adresse: string;
  // coordonnees?: {
  //   email: string;
  //   adresse: string;
  //   numeroTelephone: string;
  // };
  dateCreation?: string;
  latitude?: number;
  longitude?: number;
}

export interface PatientRequest extends UserRequest {
  role: 'PATIENT';
  lieuNaissance?: string;
  dateNaissance?: string;
  situationFamiliale?: string;
}

export interface ProSanteRequest extends UserRequest {
  role: 'PRO_SANTE';
  specialite?: string;
  description?: string;
  tarif?: number;
}

export interface AdminRequest extends UserRequest {
  role: 'ADMIN';
  niveauAcces?: string;
  estSuperAdmin?: boolean;
  departement?: string;
}

export interface UserStats {
  totalUsers: number;
  patients: number;
  pros: number;
  admins: number;
  activeUsers: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private apiUrl = 'http://localhost:10001/api/admin';

  constructor(private http: HttpClient) {}

  // Récupérer tous les utilisateurs
  getAllUsers(page: number = 0, size: number = 10, search?: string): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    if (search) {
      params = params.set('search', search);
    }

    return this.http.get(`${this.apiUrl}/users`, { 
      params, 
      observe: 'response' }).pipe(
        catchError(this.handleError)
      );
  }

  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'Une erreur est survenue';
    
    if (error.error instanceof ErrorEvent) {
      // Erreur côté client
      errorMessage = `Erreur: ${error.error.message}`;
    } else {
      // Erreur côté serveur
      if (error.status === 0) {
        errorMessage = 'Impossible de se connecter au serveur';
      } else if (error.status === 404) {
        errorMessage = 'Endpoint non trouvé';
      } else if (error.status === 500) {
        errorMessage = 'Erreur interne du serveur';
      } else {
        errorMessage = `Erreur ${error.status}: ${error.message}`;
      }
    }
    
    console.error('Erreur API:', error);
    return throwError(() => new Error(errorMessage));
  }

  // Récupérer les statistiques
  getUserStats(): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.apiUrl}/stats`);
  }

  // Activer/désactiver un utilisateur
  toggleUserStatus(userId: number, enabled: boolean): Observable<any> {
    return this.http.put(`${this.apiUrl}/users/${userId}/status`, { enabled });
  }

  // Modifier le rôle d'un utilisateur
  updateUserRole(userId: number, role: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/users/${userId}/role`, { role });
  }

  // Supprimer un utilisateur
  deleteUser(userId: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/users/${userId}`);
  }

  // Créer un nouvel utilisateur
  createUser(userData: any): Observable<any> {
    return this.http.post(`${this.apiUrl}/users`, userData);
  }
}