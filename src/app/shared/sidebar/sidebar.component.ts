import { CommonModule } from '@angular/common';
import { Component, OnInit, HostListener, Output, EventEmitter } from '@angular/core';
import { Router, RouterLink, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth/auth.service';

interface SidebarStat {
  rendezVousAujourdhui: number;
  paiementsEnAttente: number;
  consultations: number;
  notifications: number;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.css']
})
export class SidebarComponent implements OnInit {
  @Output() sidebarToggled = new EventEmitter<boolean>();

  user: any = {};
  searchTerm: string = '';
  isCollapsed = false;
  isDarkTheme = false;
  isMobileOpen = false;
  currentRoute: string = '';

  stats: SidebarStat = {
    rendezVousAujourdhui: 3,
    paiementsEnAttente: 2,
    consultations: 12,
    notifications: 5
  };

  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.currentRoute = event.urlAfterRedirects;
        // Fermer la sidebar sur mobile après navigation
        if (window.innerWidth < 768) {
          this.isMobileOpen = false;
        }
      }
    });
  }

  ngOnInit(): void {
    this.loadUserData();
    this.loadPreferences();
    this.checkMobileView();
  }

  private loadUserData(): void {
    this.user = this.authService.getUser() || {};
    // Simuler des données supplémentaires
    this.user.isOnline = true;
    this.user.photoUrl = this.user.photoUrl || 'assets/images/faces/face1.jpg';
  }

  private loadPreferences(): void {
    const collapsed = localStorage.getItem('sidebarCollapsed');
    const theme = localStorage.getItem('darkTheme');
    
    this.isCollapsed = collapsed === 'true';
    this.isDarkTheme = theme === 'true';
    
    this.applyTheme();
  }

  private checkMobileView(): void {
    if (window.innerWidth < 768) {
      this.isCollapsed = false;
      this.isMobileOpen = false;
    }
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: any): void {
    this.checkMobileView();
  }

  // === ACTIONS UTILISATEUR ===
  toggleSidebar(): void {
    this.isCollapsed = !this.isCollapsed;
    localStorage.setItem('sidebarCollapsed', this.isCollapsed.toString());
    this.sidebarToggled.emit(this.isCollapsed);
  }

  toggleMobileSidebar(): void {
    this.isMobileOpen = !this.isMobileOpen;
  }

  closeMobileSidebar(): void {
    this.isMobileOpen = false;
  }

  toggleTheme(): void {
    this.isDarkTheme = !this.isDarkTheme;
    localStorage.setItem('darkTheme', this.isDarkTheme.toString());
    this.applyTheme();
  }

  private applyTheme(): void {
    if (this.isDarkTheme) {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
  }

  onSearch(): void {
    // Implémentation de la recherche
    if (this.searchTerm.trim()) {
      console.log('Recherche:', this.searchTerm);
      // Émettre un événement ou naviguer vers la page de recherche
    }
  }

  clearSearch(): void {
    this.searchTerm = '';
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
    if (window.innerWidth < 768) {
      this.isMobileOpen = false;
    }
  }

  editProfile(): void {
    this.router.navigate(['/profil']);
  }

  goToSettings(): void {
    this.router.navigate(['/parametres']);
  }

  logout(): void {
    if (confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
      this.authService.logout();
      this.router.navigate(['/login']);
    }
  }

  handleImageError(event: any): void {
    event.target.src = 'assets/images/faces/face1.jpg';
  }

  // === MÉTHODES POUR LES STATISTIQUES ===
  refreshStats(): void {
    // Implémentation pour rafraîchir les statistiques
    console.log('Rafraîchissement des statistiques...');
  }

  // === GETTERS POUR LE TEMPLATE ===
  get isActiveDashboard(): boolean {
    return this.currentRoute === '/dashboard';
  }

  get isActiveRendezVous(): boolean {
    return this.currentRoute.startsWith('/rendez-vous');
  }

  get isActiveFactures(): boolean {
    return this.currentRoute.startsWith('/factures');
  }

  get isActiveProfil(): boolean {
    return this.currentRoute.startsWith('/profil');
  }

  get isActiveTournee(): boolean {
    return this.currentRoute.startsWith('/tournee-optimisee');
  }

  get isActivePatients(): boolean {
    return this.currentRoute.startsWith('/patients');
  }

  get isActiveDossiers(): boolean {
    return this.currentRoute.startsWith('/dossiers-medicaux');
  }

  get isActiveOrdonnances(): boolean {
    return this.currentRoute.startsWith('/ordonnances');
  }

  get isActiveConsultations(): boolean {
    return this.currentRoute.startsWith('/consultations');
  }

  get isActiveParametres(): boolean {
    return this.currentRoute.startsWith('/parametres');
  }

  get isActiveAide(): boolean {
    return this.currentRoute.startsWith('/aide');
  }
}