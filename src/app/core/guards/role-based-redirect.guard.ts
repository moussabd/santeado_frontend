import { Injectable } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';


@Injectable({
  providedIn: 'root'
})
export class RoleBasedRedirectGuard implements CanActivate {

  constructor(private authService: AuthService, private router: Router) {}

  canActivate(): boolean {
    if (this.authService.isLoggedIn()) {
      // Rediriger selon le rôle de l'utilisateur
      const user = this.authService.getUser();
      
      switch (user?.role) {
        case 'PATIENT':
          this.router.navigate(['/home']);
          break;
        case 'PRO_SANTE':
          this.router.navigate(['/tournee-optimisee']);
          break;
        case 'ADMIN':
          this.router.navigate(['/admin/dashboard']);
          break;
        default:
          // Si le rôle n'est pas reconnu, rediriger vers login
          this.router.navigate(['/login']);
      }
    } else {
      // Si non connecté, rediriger vers login
      this.router.navigate(['/login']);
    }
    
    return false; // Bloquer l'accès à la route non reconnue
  }
}