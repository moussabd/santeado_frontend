import { Injectable } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class NoManualNavigationGuard implements CanActivate {

  constructor(private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    // Autoriser uniquement si la navigation vient de l'application
    if (this.isInternalNavigation()) {
      return true;
    } else {
      // Rediriger vers la page d'accueil pour les navigations manuelles
      this.router.navigate(['/']);
      return false;
    }
  }

  private isInternalNavigation(): boolean {
    const navigation = this.router.getCurrentNavigation();
    
    // Autoriser si :
    // 1. La navigation a un état précédent (navigation interne)
    // 2. Ou c'est la navigation initiale
    // 3. Ou la navigation a été déclenchée par un événement utilisateur dans l'app
    
    return navigation?.previousNavigation !== null || 
           this.isUserInitiatedNavigation();
  }

  private isUserInitiatedNavigation(): boolean {
    // Vérifier si la navigation a été déclenchée par un clic dans l'application
    // Cette méthode peut être adaptée selon votre implémentation
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    return nav?.type === 'navigate';
  }
  
}