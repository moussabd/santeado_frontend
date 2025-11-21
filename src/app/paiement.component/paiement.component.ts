import { Component, OnInit, OnDestroy, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, interval, timer } from 'rxjs';
import { switchMap, takeUntil, takeWhile } from 'rxjs/operators';

// Services
import { PaiementService } from '../services/paiement/paiement.service';
import { AuthService } from '../services/auth/auth.service';

// Components
import { QrCodeComponent } from '../qr-code/qr-code';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';

// Interfaces
import { Facture } from '../interfaces/facture';
import { Paiement } from '../interfaces/paiement';
import { PaiementRequest } from '../interfaces/paiement.request';

// Constants
const POLLING_INTERVAL = 3000; // 3 secondes
const POLLING_DURATION = 120000; // 2 minutes

interface FactureWithUI extends Facture {
  montantASolder?: number;
  montantTotal?: number;
  methode?: "Wave" | "Orange Money" | undefined;
  isLoading?: boolean;
}

@Component({
  selector: 'app-paiement',
  standalone: true,
  imports: [CommonModule, FormsModule, QrCodeComponent, SidebarComponent],
  templateUrl: './paiement.component.html',
  styleUrls: ['./paiement.component.css']
})
export class PaiementComponent implements OnInit, OnDestroy {
  factures: FactureWithUI[] = [];
  filteredFactures: FactureWithUI[] = [];
  qrCodeData: string | null = null;
  showQrModal = false;
  paiementStatus: string | null = null;
  currentFactureId: number | null = null;
  
  // Search & Filter
  searchTerm: string = '';
  filterStatus: string = '';
  
  // Statistics
  totalFactures = 0;
  totalPaye = 0;
  totalRestant = 0;
  
  // Loading states
  isLoading = false;
  isPolling = false;
  
  // Subscriptions
  private destroy$ = new Subject<void>();
  private pollingSub: Subscription | null = null;

  constructor(
    private paiementService: PaiementService,
    private authService: AuthService,
    @Inject(PLATFORM_ID) private platformId: any
  ) {}

  ngOnInit(): void {
    this.loadFactures();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.pollingSub?.unsubscribe();
  }

  // === Chargement des factures ===
  loadFactures(): void {
    this.isLoading = true;
    const user = this.authService.getUser();
    const patientId = user?.id;

    if (!patientId) {
      console.error('Utilisateur non connecté');
      this.isLoading = false;
      return;
    }

    this.paiementService.getFacturesPatient(patientId).subscribe({
      next: (factures: Facture[]) => {
        this.factures = this.processFactures(factures);
        this.applyFilters();
        this.calculateTotals();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Erreur lors du chargement des factures', err);
        this.factures = [];
        this.filteredFactures = [];
        this.isLoading = false;
      }
    });
  }

  private processFactures(factures: Facture[]): FactureWithUI[] {
    return factures.map(f => {
      const montantPaye = f.paiement?.statut === 'SUCCES' ? (f.paiement.montant || 0) : 0;
      const montantTotal = f.montant || 0;
      const montantASolder = Math.max(montantTotal - montantPaye, 0);
      const statut = (f.etatPaiement as "SUCCES" | "EN_ATTENTE" | "ECHEC" | "PARTIEL" ) || this.computeFactureStatut(montantPaye, montantASolder);

      return {
        ...f,
        montantASolder,
        montantTotal: montantPaye,
        etatPaiement: statut,
        methode: (f.paiement?.methode as "Wave" | "Orange Money") || "Wave",
        isLoading: false
      };
    });
  }

  private computeFactureStatut(montantPaye: number, montantASolder: number): string {
    if (montantASolder === 0) return 'SUCCES';
    if (montantPaye > 0 && montantASolder > 0) return 'PARTIEL';
    return 'EN_ATTENTE';
  }

  // === Filtrage et recherche ===
  applyFilters(): void {
    let filtered = this.factures;

    // Filtre par recherche
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.toLowerCase().trim();
      filtered = filtered.filter(f => 
        f.numero.toLowerCase().includes(term) ||
        f.paiement?.patient?.nom?.toLowerCase().includes(term) ||
        f.paiement?.professionnel?.nom?.toLowerCase().includes(term)
      );
    }

    // Filtre par statut
    if (this.filterStatus) {
      filtered = filtered.filter(f => f.etatPaiement === this.filterStatus);
    }

    this.filteredFactures = filtered;
  }

  onSearchChange(): void {
    this.applyFilters();
  }

  onFilterChange(): void {
    this.applyFilters();
  }

  // === Calcul des totaux ===
  calculateTotals(): void {
    this.totalFactures = this.factures.reduce((sum, f) => sum + (f.montant || 0), 0);
    this.totalPaye = this.factures.reduce((sum, f) => sum + (f.montantTotal || 0), 0);
    this.totalRestant = this.factures.reduce((sum, f) => sum + (f.montantASolder || 0), 0);
  }

  // === Gestion des paiements ===
  initierPaiement(facture: FactureWithUI): void {
    if (!facture || !facture.montantASolder || facture.montantASolder <= 0) {
      return;
    }

    // Validation du montant
    const montantAPayer = Math.min(facture.montantASolder, facture.montant || 0);
    if (montantAPayer <= 0) {
      console.error('Montant invalide');
      return;
    }

    facture.isLoading = true;

    const dto: PaiementRequest = {
      montant: montantAPayer,
      methode: facture.methode as "Wave" | "Orange Money" || "Wave",
      datePaiement: new Date().toISOString(),
      patient: { id: facture.paiement?.patient?.id },
      professionnel: { id: facture.paiement?.professionnel?.id },
      statut: 'EN_ATTENTE'
    };

    this.paiementService.initierPaiementPourFacture(facture.id, dto).subscribe({
      next: (res: any) => {
        this.qrCodeData = res.paiementUrl;
        this.showQrModal = true;
        this.currentFactureId = facture.id;
        this.paiementStatus = 'EN_ATTENTE';
        this.startPolling(res.paiementId, facture.id);
        facture.isLoading = false;
      },
      error: (err) => {
        console.error('Erreur lors de l\'initiation du paiement', err);
        facture.isLoading = false;
        // TODO: Afficher un message d'erreur à l'utilisateur
      }
    });
  }

  private startPolling(paiementId: string, factureId: number): void {
    this.isPolling = true;
    this.pollingSub?.unsubscribe();

    this.pollingSub = interval(POLLING_INTERVAL).pipe(
      switchMap(() => this.paiementService.getDetailPaiement(+paiementId)),
      takeUntil(timer(POLLING_DURATION)),
      takeWhile(() => this.isPolling && this.showQrModal)
    ).subscribe({
      next: (paiement: Paiement) => {
        this.paiementStatus = paiement.statut;
        this.updateFactureAfterPayment(factureId, paiement);

        if (['SUCCES', 'ECHEC'].includes(paiement.statut)) {
          this.stopPolling();
        }
      },
      error: (err) => {
        console.error('Erreur lors du polling', err);
        this.stopPolling();
      }
    });
  }

  private updateFactureAfterPayment(factureId: number, paiement: Paiement): void {
    const factureIndex = this.factures.findIndex(f => f.id === factureId);
    if (factureIndex === -1) return;

    const facture = this.factures[factureIndex];
    const montantPaye = paiement.statut === 'SUCCES' ? paiement.montant : facture.montantTotal || 0;
    const montantASolder = Math.max((facture.montant || 0) - montantPaye, 0);
    const statut = paiement.statut === 'SUCCES' ? 'SUCCES' : 
                  montantPaye > 0 ? 'PARTIEL' : 'EN_ATTENTE';

    this.factures[factureIndex] = {
      ...facture,
      paiement,
      montantTotal: montantPaye,
      montantASolder,
      etatPaiement: statut
    };

    this.applyFilters();
    this.calculateTotals();
  }

  private stopPolling(): void {
    this.isPolling = false;
    this.pollingSub?.unsubscribe();
  }

  closeQrModal(): void {
    this.showQrModal = false;
    this.qrCodeData = null;
    this.currentFactureId = null;
    this.paiementStatus = null;
    this.stopPolling();
  }

  // === Utilitaires d'affichage ===
  getStatusClass(statut: string): string {
    const classes = {
      'SUCCES': 'status-success',
      'ECHEC': 'status-error', 
      'EN_ATTENTE': 'status-pending',
      'PARTIEL': 'status-partial'
    };
    return classes[statut as keyof typeof classes] || '';
  }

  getStatusLabel(statut: string): string {
    const labels = {
      'SUCCES': 'Payé',
      'ECHEC': 'Échec',
      'EN_ATTENTE': 'En attente',
      'PARTIEL': 'Partiel'
    };
    return labels[statut as keyof typeof labels] || statut;
  }

  // Validation du montant saisi
  validateMontant(facture: FactureWithUI): void {
    if (!facture.montantASolder || facture.montantASolder <= 0) {
      facture.montantASolder = Math.min(facture.montant || 0, facture.montantASolder || 0);
    }
    
    const maxMontant = facture.montant || 0;
    if (facture.montantASolder && facture.montantASolder > maxMontant) {
      facture.montantASolder = maxMontant;
    }
  }

  // Téléchargement du PDF
  downloadPdf(facture: FactureWithUI): void {
    if (!facture.urlPdf) return;
    
    if (isPlatformBrowser(this.platformId)) {
      window.open(facture.urlPdf, '_blank');
    }
  }
}