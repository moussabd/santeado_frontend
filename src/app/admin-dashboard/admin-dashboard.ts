// components/admin-dashboard/admin-dashboard.component.ts
import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { AdminService, UserRequest } from '../services/admin/admin';
import { UserStats} from "../services/admin/admin";
import { Subscription } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CreateUserModalComponent } from '../create-user-modal/create-user-modal';
// components/admin-dashboard/admin-dashboard.component.ts



@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.html',
  styleUrls: ['./admin-dashboard.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CreateUserModalComponent]
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  // Données utilisateurs
  users: UserRequest[] = [];
  stats: UserStats | null = null;
  
  // États et chargement
  loading = false;
  showInactive = false;
  
  // Pagination
  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  
  // Recherche
  searchTerm = '';
  errorMessage = '';
  
  // Souscriptions
  private subscriptions: Subscription = new Subscription();

  @ViewChild(CreateUserModalComponent) createUserModal!: CreateUserModalComponent;

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.loadStats();
    this.loadUsers();
    this.setupAutoRefresh();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  /**
   * Charge les statistiques utilisateurs
   */
  loadStats(): void {
    this.subscriptions.add(
      this.adminService.getUserStats().subscribe({
        next: (response: any) => {
          // Gestion de la réponse - selon la structure de votre API
          if (response.body) {
            this.stats = response.body; // Si vous utilisez observe: 'response'
          } else {
            this.stats = response; // Réponse directe
          }
        },
        error: (error) => {
          console.error('Erreur lors du chargement des stats:', error);
          this.showError('Erreur lors du chargement des statistiques: ' + error.message);
        }
      })
    );
  }

  /**
   * Charge la liste des utilisateurs avec pagination et recherche
   */
  loadUsers(): void {
    this.loading = true;
    this.errorMessage = '';
    
    this.subscriptions.add(
      this.adminService.getAllUsers(this.currentPage, this.pageSize, this.searchTerm).subscribe({
        next: (response: any) => {
          try {
            let usersData: UserRequest[] = [];
            let total = 0;

            // Gestion flexible de la réponse
            if (response.body) {
              // Réponse avec observe: 'response'
              const body = response.body;
              if (body.content && Array.isArray(body.content)) {
                usersData = body.content;
                total = body.totalElements || body.total || usersData.length;
              } else if (Array.isArray(body)) {
                usersData = body;
                total = body.length;
              } else {
                usersData = body.data || body.users || [];
                total = body.totalElements || body.total || usersData.length;
              }
            } else if (response.content && Array.isArray(response.content)) {
              // Réponse paginée directe
              usersData = response.content;
              total = response.totalElements || response.total || usersData.length;
            } else if (Array.isArray(response)) {
              // Tableau simple
              usersData = response;
              total = response.length;
            } else {
              // Autre format
              usersData = response.data || response.users || [];
              total = response.totalElements || response.total || usersData.length;
            }

            this.users = usersData;
            this.totalElements = total;

            // Filtrage des comptes inactifs si demandé
            if (!this.showInactive) {
              this.users = this.users.filter(user => user.enabled);
            }

          } catch (parseError) {
            console.error('Erreur de parsing des données:', parseError);
            this.showError('Erreur de format des données reçues');
            this.users = [];
          }
          
          this.loading = false;
        },
        error: (error) => {
          console.error('Erreur lors du chargement des utilisateurs:', error);
          this.showError('Erreur lors du chargement des utilisateurs: ' + error.message);
          this.users = [];
          this.loading = false;
        }
      })
    );
  }

  /**
   * Gestion de la recherche
   */
  onSearch(): void {
    this.currentPage = 0;
    this.loadUsers();
  }

  /**
   * Gestion du changement de filtre
   */
  onFilterChange(): void {
    this.currentPage = 0;
    this.loadUsers();
  }

  /**
   * Changement de page
   */
  onPageChange(page: number): void {
    if (page >= 0 && page < this.getTotalPages()) {
      this.currentPage = page;
      this.loadUsers();
    }
  }

  /**
   * Activation/désactivation d'un utilisateur
   */
  toggleUserStatus(user: UserRequest): void {
    const newStatus = !user.enabled;
    const action = newStatus ? 'activation' : 'désactivation';
    
    if (confirm(`Êtes-vous sûr de vouloir ${newStatus ? 'activer' : 'désactiver'} le compte de ${user.prenom} ${user.nom} ?`)) {
      this.subscriptions.add(
        this.adminService.toggleUserStatus(user.id!, newStatus).subscribe({
          next: () => {
            user.enabled = newStatus;
            this.showSuccess(`Compte ${newStatus ? 'activé' : 'désactivé'} avec succès`);
            this.loadStats();
          },
          error: (error) => {
            console.error(`Erreur lors de l'${action}:`, error);
            this.showError(`Erreur lors de l'${action} du compte: ${error.message}`);
          }
        })
      );
    }
  }

  /**
   * Modification du rôle d'un utilisateur
   */
  updateUserRole(user: UserRequest, newRole: string): void {
    const oldRole = this.getRoleLabel(user.role);
    const newRoleLabel = this.getRoleLabel(newRole);
    
    if (confirm(`Changer le rôle de ${user.prenom} ${user.nom} de ${oldRole} à ${newRoleLabel} ?`)) {
      this.subscriptions.add(
        this.adminService.updateUserRole(user.id!, newRole).subscribe({
          next: () => {
            user.role = newRole as any;
            this.showSuccess(`Rôle modifié avec succès`);
            this.loadStats();
          },
          error: (error) => {
            console.error('Erreur lors du changement de rôle:', error);
            this.showError('Erreur lors du changement de rôle: ' + error.message);
          }
        })
      );
    }
  }

  /**
   * Suppression d'un utilisateur
   */
  deleteUser(user: UserRequest): void {
    if (confirm(`Êtes-vous sûr de vouloir supprimer définitivement l'utilisateur ${user.prenom} ${user.nom} ? Cette action est irréversible.`)) {
      this.subscriptions.add(
        this.adminService.deleteUser(user.id!).subscribe({
          next: () => {
            this.users = this.users.filter(u => u.id !== user.id);
            this.showSuccess('Utilisateur supprimé avec succès');
            this.loadStats();
            
            if (this.users.length === 0 && this.currentPage > 0) {
              this.currentPage--;
              this.loadUsers();
            }
          },
          error: (error) => {
            console.error('Erreur lors de la suppression:', error);
            this.showError('Erreur lors de la suppression de l\'utilisateur: ' + error.message);
          }
        })
      );
    }
  }

  /**
   * Calcul du pourcentage pour les statistiques
   */
  getPercentage(part: number | undefined, total: number | undefined): string {
    if (total === undefined || total === 0 || part === undefined) return '0';
    return ((part / total) * 100).toFixed(1);
  }

  /**
   * Gestion de la pagination - calcul des pages à afficher
   */
  getPages(): number[] {
    const totalPages = this.getTotalPages();
    const pages: number[] = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(0, this.currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages - 1, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(0, endPage - maxVisiblePages + 1);
    }
    
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  /**
   * Calcul du nombre total de pages
   */
  getTotalPages(): number {
    return Math.ceil(this.totalElements / this.pageSize);
  }

  /**
   * Classes CSS pour les badges de rôle
   */
  getRoleBadgeClass(role: string): string {
    switch (role) {
      case 'ADMIN': return 'badge bg-danger';
      case 'PRO_SANTE': return 'badge bg-warning';
      case 'PATIENT': return 'badge bg-info';
      default: return 'badge bg-secondary';
    }
  }

  /**
   * Libellés des rôles pour l'affichage
   */
  getRoleLabel(role: string): string {
    switch (role) {
      case 'ADMIN': return 'Administrateur';
      case 'PRO_SANTE': return 'Professionnel de santé';
      case 'PATIENT': return 'Patient';
      default: return role;
    }
  }

  /**
   * Rafraîchissement automatique périodique
   */
  private setupAutoRefresh(): void {
    const interval = setInterval(() => {
      if (!this.loading) {
        this.loadStats();
      }
    }, 30000);

    this.subscriptions.add({ unsubscribe: () => clearInterval(interval) });
  }

  /**
   * Ouverture de la modal de création d'utilisateur
   */
  openCreateUserModal(): void {
    if (this.createUserModal) {
      this.createUserModal.open();
    }
  }

  /**
   * Méthode appelée quand un utilisateur est créé
   */
  onUserCreated(): void {
    this.loadUsers();
    this.loadStats();
  }

  /**
   * Méthode appelée quand la modal est fermée
   */
  onModalClosed(): void {
    console.log('Modal de création utilisateur fermée');
    // Optionnel: recharger les données
    this.loadStats();
    this.loadUsers();
  }

  /**
   * Édition d'un utilisateur
   */
  editUser(user: UserRequest): void {
    console.log('Éditer utilisateur:', user);
    this.showInfo('Fonctionnalité d\'édition d\'utilisateur à implémenter');
  }

  // Méthodes d'affichage des notifications
  private showSuccess(message: string): void {
    // Remplacez par votre système de notifications
    console.log('SUCCESS:', message);
    // Exemple avec alert temporaire
    alert(`Succès: ${message}`);
  }

  private showError(message: string): void {
    console.error('ERROR:', message);
    this.errorMessage = message;
    // Exemple avec alert temporaire
    alert(`Erreur: ${message}`);
  }

  private showInfo(message: string): void {
    console.log('INFO:', message);
    alert(`Info: ${message}`);
  }
}