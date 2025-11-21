import { Component, AfterViewInit, OnInit, OnDestroy } from '@angular/core';
import mapboxgl from 'mapbox-gl';
import { SidebarComponent } from "../shared/sidebar/sidebar.component";
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProSanteService } from '../services/pro-sante/pro-sante.service';
import { ProSante } from '../interfaces/pro-sante';
import { RendezVousService } from '../services/rdv/rendez-vous.service';
import { RendezVous } from '../interfaces/rendez-vous';
import { AuthService } from '../services/auth/auth.service';
import { Router } from '@angular/router';
import { firstValueFrom, interval, Subscription } from 'rxjs';
import { NotificationService } from '../services/notification/notification.service';
import { Notification } from '../interfaces/notification';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [SidebarComponent, CommonModule, FormsModule],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
  providers: [DatePipe]
})
export class HomeComponent implements AfterViewInit, OnInit, OnDestroy {
  map!: mapboxgl.Map;
  latitude: number = 0;
  longitude: number = 0;
  rayonKm: number = 10;

  searchQuery: string = '';
  specialites: string[] = [
    "Généraliste", "Pédiatre", "Cardiologue", "Gynécologue", "Dentiste",
    "Dermatologue", "Ophtalmologue", "Orthopédiste", "ORL", "Neurologue"
  ];

  selectedSpecialite: string = 'Généraliste';
  tarifMax: number = 100;
  marker!: mapboxgl.Marker;
  pros: ProSante[] = [];
  filteredPros: ProSante[] = [];

  selectedPro: ProSante | null = null;
  rendezVousDate: string = '';
  creneauxDisponibles: string[] = [];
  selectedCreneau: string = '';

  showErrorModal: boolean = false;
  showSuccessModal: boolean = false;

  // Notifications
  notifications: Notification[] = [];
  showNotifications: boolean = false;
  unreadCount: number = 0;
  private notificationSubscription!: Subscription;
  private notificationRefreshSubscription!: Subscription;

  // Loading states
  isLoading: boolean = false;
  isSearching: boolean = false;
  isTakingAppointment: boolean = false;

  constructor(
    private proSanteService: ProSanteService,
    private rendezVousService: RendezVousService,
    private authService: AuthService,
    private router: Router,
    private notificationService: NotificationService,
    private datePipe: DatePipe
  ) {}

  ngOnInit(): void {
    const currentUser = this.authService.getUser();
    if (!currentUser || currentUser.role !== 'PATIENT') {
      this.router.navigate(['/tournee-optimisee']);
      return;
    }

    this.loadNotifications();
    this.setupNotificationPolling();
    this.search();
    this.checkDossierMedicalNotifications();
  }

  ngAfterViewInit(): void {
    this.detectLocation();
  }

  ngOnDestroy(): void {
    if (this.notificationSubscription) {
      this.notificationSubscription.unsubscribe();
    }
    if (this.notificationRefreshSubscription) {
      this.notificationRefreshSubscription.unsubscribe();
    }
  }

  loadNotifications(): void {
    this.isLoading = true;
    this.notificationService.getNotifications().subscribe({
      next: (notifs) => {
        this.notifications = notifs;
        this.updateUnreadCount();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Erreur chargement notifications', err);
        this.isLoading = false;
      }
    });
  }

  updateUnreadCount(): void {
    this.unreadCount = this.notifications.filter(notif => !notif.lu).length;
  }

  setupNotificationPolling(): void {
    this.notificationRefreshSubscription = interval(30000).subscribe(() => {
      this.notificationService.getUnreadCount().subscribe({
        next: (count) => {
          if (count !== this.unreadCount) {
            this.loadNotifications();
          }
        },
        error: (err) => {
          console.error('Erreur vérification nouvelles notifications', err);
        }
      });
    });
  }

  checkDossierMedicalNotifications(): void {
    const hasDossierMedicalNotification = this.notifications.some(
      notif => notif.type === 'DOSSIER_MEDICAL' && !notif.lu
    );

    if (!hasDossierMedicalNotification) {
      setTimeout(() => {
        this.notificationService.createDossierMedicalRappel().subscribe({
          next: () => {
            this.loadNotifications();
          },
          error: (err) => {
            console.error('Erreur création notification dossier médical', err);
          }
        });
      }, 5000);
    }
  }

  markAsRead(notificationId: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    this.notificationService.markAsRead(notificationId).subscribe({
      next: () => {
        this.loadNotifications();
        
        const notification = this.notifications.find(n => n.id === notificationId);
        if (notification && notification.lien) {
          this.router.navigate([notification.lien]);
        }
      },
      error: (err) => {
        console.error('Erreur marquage notification', err);
      }
    });
  }

  markAllAsRead(): void {
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.loadNotifications();
        this.showNotifications = false;
      },
      error: (err) => {
        console.error('Erreur marquage toutes notifications', err);
      }
    });
  }

  toggleNotifications(): void {
    this.showNotifications = !this.showNotifications;
  }

  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    if (!target.closest('.notification-container')) {
      this.showNotifications = false;
    }
  }

  detectLocation(): void {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          this.latitude = position.coords.latitude;
          this.longitude = position.coords.longitude;

          this.initMap();
          this.reverseGeocode(this.longitude, this.latitude);
          this.search();

          navigator.geolocation.watchPosition(
            (pos) => {
              this.latitude = pos.coords.latitude;
              this.longitude = pos.coords.longitude;
              if (this.map) {
                this.map.setCenter([this.longitude, this.latitude]);
                this.marker.setLngLat([this.longitude, this.latitude]);
              }
              this.reverseGeocode(this.longitude, this.latitude);
              this.search();
            },
            (error) => console.error('Erreur de géolocalisation', error),
            { enableHighAccuracy: true }
          );
        },
        (error) => {
          console.error('Erreur de géolocalisation initiale', error);
          this.latitude = 48.8566;
          this.longitude = 2.3522;
          this.initMap();
          this.search();
        },
        { enableHighAccuracy: true }
      );
    } else {
      console.warn('La géolocalisation n\'est pas supportée par ce navigateur.');
      this.latitude = 48.8566;
      this.longitude = 2.3522;
      this.initMap();
      this.search();
    }
  }

  initMap(): void {
    (mapboxgl as any).accessToken = 'pk.eyJ1IjoiamF3ayIsImEiOiJjbWJ4c2hnam8wcTFyMmtzNjlwODV3OXA5In0.mWgOmSTlFKW9eZF9WntwZA';

    this.map = new mapboxgl.Map({
      container: 'map',
      style: 'mapbox://styles/mapbox/streets-v12',
      center: [this.longitude, this.latitude],
      zoom: 12
    });

    this.marker = new mapboxgl.Marker({ color: 'blue', draggable: true })
      .setLngLat([this.longitude, this.latitude])
      .addTo(this.map);

    this.marker.on('dragend', () => {
      const lngLat = this.marker.getLngLat();
      this.longitude = lngLat.lng;
      this.latitude = lngLat.lat;
      this.reverseGeocode(this.longitude, this.latitude);
      this.search();
    });

    this.map.addControl(new mapboxgl.NavigationControl());

    this.map.on('load', () => {
      this.updateMapMarkers();
    });
  }

  updateMapMarkers(): void {
    const existingMarkers = document.querySelectorAll('.pro-marker');
    existingMarkers.forEach(marker => marker.remove());

    this.filteredPros.forEach(pro => {
      const el = document.createElement('div');
      el.className = 'pro-marker';
      el.innerHTML = `
        <div class="w-8 h-8 bg-green-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center">
          <i class="bi bi-heart-pulse text-white text-sm"></i>
        </div>
      `;

      if (typeof pro.longitude === 'number' && typeof pro.latitude === 'number') {
        new mapboxgl.Marker(el)
          .setLngLat([pro.longitude, pro.latitude])
          .setPopup(
            new mapboxgl.Popup({ offset: 25 })
              .setHTML(`
                <div class="p-2">
                  <h3 class="font-semibold">Dr. ${pro.prenom} ${pro.nom}</h3>
                  <p class="text-sm text-gray-600">${pro.specialite}</p>
                  <p class="text-sm text-green-600 font-semibold">${pro.tarif} XOF</p>
                  <p class="text-xs text-gray-500">À ${pro.distanceKm?.toFixed(1)} km</p>
                </div>
              `)
          )
          .addTo(this.map);
      }
    });
  }

  reverseGeocode(lon: number, lat: number): void {
    const accessToken = (mapboxgl as any).accessToken;
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${lon},${lat}.json?access_token=${accessToken}`;

    fetch(url)
      .then(response => response.json())
      .then(data => {
        if (data && data.features && data.features.length > 0) {
          this.searchQuery = data.features[0].place_name;
        }
      })
      .catch(error => {
        console.error('Erreur lors du reverse geocoding', error);
      });
  }

  searchLocation(): void {
    this.search();
  }

  search(): void {
    this.isSearching = true;

    const criteres = {
      specialite: this.selectedSpecialite,
      tarifMax: this.tarifMax,
      latitude: this.latitude,
      longitude: this.longitude,
      rayonKm: this.rayonKm
    };

    this.proSanteService.rechercherPro(criteres).subscribe({
      next: (pros: ProSante[] | null) => {
        this.pros = pros ?? [];
        this.pros = this.pros.map(pro => ({
          ...pro,
          distance: this.calculateDistance(
            this.latitude,
            this.longitude,
            pro.latitude ?? 0,
            pro.longitude ?? 0
          ),
          disponible: true
        }));       
        this.filtrerDisponibles();
        this.isSearching = false;
      },
      error: (err) => {
        console.error('Erreur recherche professionnels', err);
        this.isSearching = false;
      }
    });
  }

  calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371;
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.deg2rad(lat1)) * Math.cos(this.deg2rad(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2); 
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
    return R * c;
  }

  deg2rad(deg: number): number {
    return deg * (Math.PI/180);
  }

  async filtrerDisponibles(): Promise<void> {
    if (!this.pros || this.pros.length === 0) {
      this.filteredPros = [];
      this.updateMapMarkers();
      return;
    }

    // Si aucune date n'est sélectionnée, afficher tous les professionnels
    if (!this.rendezVousDate) {
      this.filteredPros = [...this.pros];
      this.updateMapMarkers();
      return;
    }

    // Si une date est sélectionnée, filtrer selon la disponibilité
    const dateStr = this.rendezVousDate;
    const verifs = this.pros.map(async pro => {
      try {
        const creneaux = await firstValueFrom(this.rendezVousService.getCreneauxDisponibles(pro.id!, dateStr));
        return { 
          pro, 
          disponible: Array.isArray(creneaux) && creneaux.length > 0 
        };
      } catch (error) {
        console.error(`Erreur vérification disponibilité pour ${pro.prenom} ${pro.nom}`, error);
        return { pro, disponible: false };
      }
    });

    const resultats = await Promise.all(verifs);
    this.filteredPros = resultats.map(r => ({
      ...r.pro,
      disponible: r.disponible
    }));
    
    this.updateMapMarkers();
  }

  onProSelected(): void {
    // Réinitialiser les créneaux quand on change de professionnel
    this.creneauxDisponibles = [];
    this.selectedCreneau = '';
    
    // Si un professionnel ET une date sont sélectionnés, charger les créneaux
    if (this.selectedPro && this.rendezVousDate) {
      this.loadCreneauxDisponibles();
    }
  }

  onDateSelected(): void {
    // Réinitialiser les créneaux quand on change de date
    this.creneauxDisponibles = [];
    this.selectedCreneau = '';
    
    // Filtrer les professionnels disponibles à cette date
    this.filtrerDisponibles();
    
    // Si un professionnel est déjà sélectionné, charger ses créneaux
    if (this.selectedPro) {
      this.loadCreneauxDisponibles();
    }
  }

  loadCreneauxDisponibles(): void {
    if (!this.selectedPro || !this.rendezVousDate) return;

    this.rendezVousService.getCreneauxDisponibles(this.selectedPro.id!, this.rendezVousDate).subscribe({
      next: (data: any) => {
        this.creneauxDisponibles = Array.isArray(data) ? data : [];
        if (this.creneauxDisponibles.length > 0) {
          this.selectedCreneau = this.creneauxDisponibles[0];
        } else {
          this.selectedCreneau = '';
        }
      },
      error: (err) => {
        console.error('Erreur chargement créneaux', err);
        this.creneauxDisponibles = [];
        this.selectedCreneau = '';
      }
    });
  }

  /**
   * MODIFICATION PRINCIPALE : Validation améliorée pour sélection facultative du professionnel
   */
  prendreRendezVous(): void {
    // Vérifier que les champs obligatoires sont remplis
    // if (!this.rendezVousDate) {
    //   alert("Veuillez sélectionner une date.");
    //   return;
    // }

    // Si aucun professionnel n'est sélectionné, demander à l'utilisateur d'en choisir un
    // if (!this.selectedPro) {
    //   alert("Veuillez sélectionner un professionnel parmi la liste.");
    //   return;
    // }

    // Vérifier qu'un créneau est sélectionné
    // if (!this.selectedCreneau) {
    //   alert("Veuillez sélectionner un créneau horaire.");
    //   return;
    // }

    this.isTakingAppointment = true;

    // Combiner la date et l'heure
    const dateTimeString = `${this.rendezVousDate}T${this.selectedCreneau}`;
    const dateObj = new Date(dateTimeString);
    
    if (isNaN(dateObj.getTime())) {
      alert("La date ou le créneau est invalide.");
      this.isTakingAppointment = false;
      return;
    }

    const rdv: RendezVous = {
      proSante: this.selectedPro!,
      patient: this.authService.getUser(),
      dateHeure: dateObj.toISOString(),
      statut: 'EN_ATTENTE',
    };
    
    this.rendezVousService.creerRendezVous(rdv).subscribe({
      next: () => {
        this.showSuccessModal = true;
        this.isTakingAppointment = false;
        
        // Notification de confirmation
        this.notificationService.createRdvConfirmation(
          this.selectedPro!,
          this.rendezVousDate,
          this.selectedCreneau
        ).subscribe({
          next: () => {
            this.loadNotifications();
          },
          error: (err) => {
            console.error('Erreur création notification', err);
          }
        });

        // Réinitialiser le formulaire
        this.resetForm();
      },
      error: (err) => {
        console.error('Erreur prise de RDV', err);
        alert('Une erreur est survenue lors de la prise de rendez-vous. Veuillez réessayer.');
        this.isTakingAppointment = false;
      }
    });
  }

  /**
   * Réinitialiser le formulaire après une prise de RDV réussie
   */
  resetForm(): void {
    this.selectedPro = null;
    this.selectedCreneau = '';
    this.rendezVousDate = '';
    this.creneauxDisponibles = [];
    this.filteredPros = [...this.pros];
  }

  simulateNotification(): void {
    this.notificationService.simulateNewNotification('SYSTEME').subscribe({
      next: () => {
        this.loadNotifications();
      },
      error: (err) => {
        console.error('Erreur simulation notification', err);
      }
    });
  }

  formatNotificationDate(date: Date): string {
    return this.datePipe.transform(date, 'dd/MM/yy à HH:mm') || '';
  }

  getNotificationIcon(type: string): string {
    const icons: { [key: string]: string } = {
      'RDV_CONFIRME': 'bi-calendar-check',
      'DOSSIER_MEDICAL': 'bi-file-medical',
      'RAPPEL_RDV': 'bi-bell',
      'SYSTEME': 'bi-info-circle',
      'AUTRE': 'bi-megaphone'
    };
    return icons[type] || 'bi-bell';
  }

  getNotificationColor(type: string): string {
    const colors: { [key: string]: string } = {
      'RDV_CONFIRME': 'text-blue-500',
      'DOSSIER_MEDICAL': 'text-green-500',
      'RAPPEL_RDV': 'text-orange-500',
      'SYSTEME': 'text-purple-500',
      'AUTRE': 'text-gray-500'
    };
    return colors[type] || 'text-gray-500';
  }

  fermerErrorModal(): void {
    this.showErrorModal = false;
  }

  fermerSuccessModal(): void {
    this.showSuccessModal = false;
  }

  allerMesRdv(): void {
    this.showSuccessModal = false;
    this.router.navigate(['/rdv']);
  }

  allerMesFiches(): void {
    this.showSuccessModal = false;
    this.router.navigate(['/dossiers-historique']);
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('fr-FR').format(price);
  }

  /**
   * Réinitialiser tous les filtres de recherche
   */
  resetFilters(): void {
    this.selectedSpecialite = 'Généraliste';
    this.tarifMax = 100;
    this.rayonKm = 10;
    this.selectedPro = null;
    this.rendezVousDate = '';
    this.selectedCreneau = '';
    this.creneauxDisponibles = [];
    this.search();
  }
}