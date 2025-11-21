import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';

@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate {

  constructor(private authService: AuthService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const expectedRoles = route.data['roles'] as Array<string>;
    
    if (!expectedRoles) {
      console.error('Aucun rôle spécifié pour cette route');
      return false;
    }

    if (this.authService.isLoggedIn() && 
        this.authService.hasAnyRole(expectedRoles) && 
        !this.authService.isTokenExpired()) {
      return true;
    } else {
      this.router.navigate(['/']);
      return false;
    }
  }
}