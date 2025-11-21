import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, Inject, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

// FullCalendar
import { FullCalendarModule } from '@fullcalendar/angular';
import { CalendarOptions, DateSelectArg, EventClickArg, EventDropArg, EventHoveringArg } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import frLocale from '@fullcalendar/core/locales/fr';

// Mapbox
import mapboxgl from 'mapbox-gl';

// Components & Services
import { SidebarComponent } from '../shared/sidebar/sidebar.component';
import { RendezVousService } from '../services/rdv/rendez-vous.service';
import { AuthService } from '../services/auth/auth.service';

// Interfaces
import { RendezVous } from '../interfaces/rendez-vous';
import { environment } from '../environments/environment';


interface OptimizedRoute {
  distance: number;
  duration: number;
  coordinates: number[][];
}

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  color: string;
  textColor: string;
  extendedProps: {
    idPatient: number;
    adresse: string;
    latitude: number;
    longitude: number;
    telephone?: string;
    notes?: string;
  };
}

interface ModalAction {
  label: string;
  action: () => void;
  style: string;
}

@Component({
  selector: 'app-tournee-optimisee',
  standalone: true,
  imports: [CommonModule, FullCalendarModule, SidebarComponent, RouterLink],
  templateUrl: './tournee-optimisee.component.html',
  styleUrls: ['./tournee-optimisee.component.css']
})
export class TourneeOptimiseeComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef;

  // Données
  rdvs: RendezVous[] = [];
  optimizedRoute: OptimizedRoute | null = null;
  isLoading = true;
  hasError = false;

  // Mapbox
  map: mapboxgl.Map | null = null;
  markers: mapboxgl.Marker[] = [];
  private isBrowser: boolean;
  private mapStyleIndex = 0;
  private mapStyles = [
    'mapbox://styles/mapbox/light-v11',
    'mapbox://styles/mapbox/streets-v12',
    'mapbox://styles/mapbox/satellite-streets-v12'
  ];

  // Modals
  showModal = false;
  modalTitle = '';
  modalMessage = '';
  modalConfirmCallback: (() => void) | null = null;
  modalActions: ModalAction[] = [];

  showMedicalModal = false;
  medicalPatientName = '';
  medicalPatientId: number | null = null;
  medicalDate = '';

  // Toast
  showToast = false;
  toastMessage = '';
  toastType: 'success' | 'error' | 'warning' = 'success';

  // Gestion des subscriptions
  private destroy$ = new Subject<void>();

  // Configuration Calendar
 calendarOptions: CalendarOptions = {
    locale: frLocale,
    plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek'
    },
    views: {
      timeGridWeek: {
        titleFormat: { year: 'numeric', month: 'short', day: 'numeric' }
      },
      timeGridDay: {
        titleFormat: { year: 'numeric', month: 'long', day: 'numeric' }
      }
    },
    selectable: true,
    selectMirror: true,
    editable: true,
    droppable: true,
    nowIndicator: true,
    dayMaxEvents: 4,
    weekends: true,
    weekNumbers: true,
    weekNumberCalculation: 'ISO',
    showNonCurrentDates: true,
    fixedWeekCount: false,
    height: 'auto',
    contentHeight: 'auto',
    expandRows: true,
    slotMinTime: '06:00:00',
    slotMaxTime: '22:00:00',
    
    // Gestion des dates
    select: this.handleDateSelect.bind(this),
    eventClick: this.onEventClick.bind(this),
    eventDrop: this.onEventDrop.bind(this),
    eventResize: this.onEventResize.bind(this),
    eventDidMount: this.onEventDidMount.bind(this),
    eventMouseEnter: this.onEventHover.bind(this),
    eventMouseLeave: this.onEventLeave.bind(this),
    datesSet: this.onDatesSet.bind(this),
    
    // Personnalisation
    events: [],
    eventColor: '#3b82f6',
    eventTextColor: '#ffffff',
    eventDisplay: 'block',
    eventTimeFormat: {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    },
    
    // Personnalisation des vues
    dayHeaderFormat: { weekday: 'short', day: 'numeric' },
    titleFormat: { year: 'numeric', month: 'long' },
    
    // Gestion du temps
    slotDuration: '00:30:00',
    slotLabelFormat: {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }
  };

  constructor(
    private rendezVousService: RendezVousService,
    private authService: AuthService,
    private router: Router,
    @Inject(PLATFORM_ID) platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.loadRendezVous();
  }

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      this.initializeMap();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.cleanupMap();
  }

  // === CHARGEMENT DES DONNÉES ===
  private loadRendezVous(): void {
  this.isLoading = true;
  this.hasError = false;

  const currentUser = this.authService.getUser();
  const proId = currentUser?.id;

  if (!proId) {
    this.handleError('Utilisateur non connecté');
    return;
  }

  this.rendezVousService.getRendezVousPro(proId)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (rdvs: RendezVous[]) => {
        // S'assurer que rdvs est toujours un tableau
        this.rdvs = Array.isArray(rdvs) ? rdvs : [];
        
        console.log('Rendez-vous chargés:', this.rdvs.length, this.rdvs);
        
        this.initCalendrier();
        
        if (this.map && this.isBrowser) {
          setTimeout(() => {
            this.placerMarkers();
            this.tracerItineraire();
          }, 500);
        }
        
        this.isLoading = false;
        this.showToastMessage(`Tournée chargée avec ${this.rdvs.length} rendez-vous`, 'success');
      },
      error: (error) => {
        console.error('Erreur lors du chargement des rendez-vous:', error);
        this.rdvs = []; // Réinitialiser en cas d'erreur
        this.handleError('Erreur lors du chargement des rendez-vous');
      }
    });
}

  // === INITIALISATION MAPBOX ===
  private initializeMap(): void {
    if (!this.isBrowser || !environment.mapboxToken) {
      console.warn('Mapbox non disponible');
      return;
    }

    try {
      mapboxgl.accessToken = environment.mapboxToken;

      this.map = new mapboxgl.Map({
        container: this.mapContainer.nativeElement,
        style: this.mapStyles[this.mapStyleIndex],
        center: [14.73, -17.44], // Dakar par défaut
        zoom: 10,
        pitch: 45,
        bearing: -17.6,
        antialias: true
      });

      this.map.addControl(new mapboxgl.NavigationControl(), 'top-right');
      
      this.map.on('load', () => {
        console.log('Mapbox map loaded successfully');
        if (this.rdvs.length > 0) {
          this.placerMarkers();
          this.tracerItineraire();
        }
      });

      this.map.on('error', (e) => {
        console.error('Mapbox error:', e);
        this.handleError('Erreur de chargement de la carte');
      });

    } catch (error) {
      console.error('Erreur lors de l\'initialisation de Mapbox:', error);
      this.handleError('Impossible de charger la carte');
    }
  }

  private cleanupMap(): void {
    this.markers.forEach(marker => marker.remove());
    this.markers = [];
    
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  // === CALENDRIER ===
  private initCalendrier(): void {
  // Vérification de sécurité pour s'assurer que rdvs n'est pas null/undefined
  if (!this.rdvs || !Array.isArray(this.rdvs)) {
    console.warn('Données de rendez-vous invalides pour le calendrier');
    this.rdvs = [];
    return;
  }

  const events = this.rdvs
    .filter(rdv => {
      // Vérifications complètes pour éviter les erreurs
      return rdv && 
             rdv.patient && 
             rdv.dateHeure && 
             rdv.patient.nom;
    })
    .map((rdv, index) => {
      const patient = rdv.patient!;
      const startDate = new Date(rdv.dateHeure);
      
      // Vérification que la date est valide
      if (isNaN(startDate.getTime())) {
        console.warn('Date invalide pour le rendez-vous:', rdv);
        return null;
      }

      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // +1 heure par défaut
      
      return {
        id: `rdv-${rdv.id || index}`,
        title: `${patient.nom} `.trim(),
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        allDay: false,
        color: this.getEventColor(startDate),
        textColor: '#ffffff',
        borderColor: 'transparent',
        classNames: ['custom-event', `priority-${this.getEventPriority(startDate)}`],
        extendedProps: {
          idPatient: patient.id,
          adresse: patient.adresse || 'Adresse non disponible',
          latitude: patient.latitude || 0,
          longitude: patient.longitude || 0,
          duration: '1h',
          type: 'consultation',
          status: this.getEventStatus(startDate)
        },
        display: 'block',
        overlap: false,
        constraint: 'businessHours'
      };
    })
    .filter(event => event !== null); // Filtrer les événements invalides

  // Mettre à jour les options du calendrier
  this.calendarOptions = {
    ...this.calendarOptions,
    events: events
  };
}
  // private getEventColor(date: Date): string {
  //   const now = new Date();
  //   const diffTime = date.getTime() - now.getTime();
  //   const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  //   if (diffDays < 0) return '#6b7280'; // Passé
  //   if (diffDays === 0) return '#ef4444'; // Aujourd'hui
  //   if (diffDays <= 2) return '#f59e0b'; // Dans 2 jours
  //   if (diffDays <= 7) return '#3b82f6'; // Cette semaine
  //   return '#10b981'; // Futur
  // }

  // === GESTION DES ÉVÉNEMENTS CALENDRIER ===
  handleDateClick(selectInfo: any): void {
    const title = `📅 Nouveau Rendez-vous`;
    const message = `Voulez-vous créer un nouveau rendez-vous pour le ${selectInfo.startStr} ?`;
    
    this.openModal(
      title,
      message,
      () => this.createNewRendezVous(selectInfo.startStr)
    );
  }

  // onEventDrop(info: EventDropArg): void {
  //   const newDate = info.event.start!;
  //   const eventTitle = info.event.title;
    
  //   this.openModal(
  //     '📆 Déplacement de RDV',
  //     `Confirmez-vous le déplacement du RDV de ${eventTitle} au ${newDate.toLocaleDateString('fr-FR')} ?`,
  //     () => this.updateRendezVousDate(info.event.id, newDate)
  //   );
  // }

  onEventClick(info: EventClickArg): void {
    const patientId = info.event.extendedProps['idPatient'];
    const nom = info.event.title;
    const date = info.event.start!.toLocaleDateString('fr-FR');
    const adresse = info.event.extendedProps['adresse'];

    // Centrer la carte sur le patient
    const latitude = info.event.extendedProps['latitude'];
    const longitude = info.event.extendedProps['longitude'];
    
    if (latitude && longitude && this.map) {
      this.map.flyTo({
        center: [longitude, latitude],
        zoom: 15,
        essential: true,
        duration: 1500
      });
    }

    // Afficher les options
    this.modalActions = [
      {
        label: '📋 Créer dossier médical',
        action: () => this.openMedicalModal(nom, patientId, date),
        style: 'bg-blue-600 hover:bg-blue-700'
      },
      {
        label: '✏️ Modifier le RDV',
        action: () => this.editRendezVous(info.event.id),
        style: 'bg-green-600 hover:bg-green-700'
      },
      {
        label: '🗑️ Supprimer le RDV',
        action: () => this.deleteRendezVous(info.event.id, nom),
        style: 'bg-red-600 hover:bg-red-700'
      }
    ];

    this.openModal(
      `👨‍⚕️ Rendez-vous - ${nom}`,
      `📅 ${date}\n📍 ${adresse}\n\nQue souhaitez-vous faire ?`
    );
  }

  onEventMount(info: any): void {
    // Tooltip personnalisé
    info.el.title = `Double-cliquez pour plus d'options - ${info.event.title}`;
    
    info.el.addEventListener('dblclick', (e: Event) => {
      e.stopPropagation();
      this.onEventClick({ event: info.event } as EventClickArg);
    });
  }

  // === MAPBOX - MARKERS ET ITINÉRAIRE ===
 private placerMarkers(): void {
  if (!this.map || !this.isBrowser) return;

  // Vérification que rdvs est valide
  if (!this.rdvs || !Array.isArray(this.rdvs)) {
    console.warn('Données de rendez-vous invalides pour les marqueurs');
    return;
  }

  // Nettoyer les anciens markers
  this.markers.forEach(marker => marker.remove());
  this.markers = [];

  const bounds = new mapboxgl.LngLatBounds();
  let validLocations = 0;

  this.rdvs.forEach((rdv, index) => {
    // Vérifications de sécurité
    if (!rdv || !rdv.patient) {
      console.warn('Rendez-vous ou patient manquant à l\'index', index);
      return;
    }

    const patient = rdv.patient;
    const { latitude, longitude } = patient;

    // Vérification des coordonnées
    if (latitude && longitude && !isNaN(latitude) && !isNaN(longitude)) {
      // Créer un élément personnalisé pour le marker
      const el = document.createElement('div');
      el.className = 'custom-marker';
      el.innerHTML = `
        <div class="marker-pulse">
          <div class="marker-content">${index + 1}</div>
        </div>
      `;

      const marker = new mapboxgl.Marker({ element: el })
        .setLngLat([longitude, latitude])
        .setPopup(new mapboxgl.Popup({ offset: 25 })
          .setHTML(this.getPopupContent(rdv))
        )
        .addTo(this.map!);

      // Gestion des clics sur le popup
      marker.getElement().addEventListener('click', () => {
        const popup = marker.getPopup();
        if (popup) {
          popup.addTo(this.map!);
        }
      });

      this.markers.push(marker);
      bounds.extend([longitude, latitude]);
      validLocations++;
    } else {
      console.warn('Coordonnées invalides pour le patient:', patient.nom);
    }
  });

  // Ajuster la vue si on a des markers valides
  if (validLocations > 0 && !bounds.isEmpty()) {
    this.map.fitBounds(bounds, {
      padding: { top: 50, bottom: 50, left: 50, right: 50 },
      duration: 1500
    });
  } else {
    console.warn('Aucun marqueur valide à afficher');
  }
}


  private getPopupContent(rdv: RendezVous): string {
    const patient = rdv.patient!;
    const date = new Date(rdv.dateHeure).toLocaleString('fr-FR');
    
    return `
      <div class="p-2 min-w-[200px]">
        <h3 class="font-bold text-lg text-gray-800">${patient.nom}</h3>
        <p class="text-sm text-gray-600 mt-1">📅 ${date}</p>
        <p class="text-sm text-gray-600">📍 ${patient.adresse || 'Adresse non disponible'}</p>
    
        <div class="mt-3 flex gap-2">
          <button class="popup-btn medical-btn" onclick="event.stopPropagation(); window.angularComponent?.openMedicalModal('${patient.nom}', ${patient.id}, '${date}')">
            🩺 Dossier
          </button>
          <button class="popup-btn directions-btn" onclick="event.stopPropagation(); window.angularComponent?.getDirections(${patient.latitude}, ${patient.longitude})">
            🗺️ Itinéraire
          </button>
        </div>
      </div>
    `;
  }

  private async tracerItineraire(): Promise<void> {
    if (!this.map || !this.isBrowser || this.rdvs.length < 2) {
      this.optimizedRoute = null;
      return;
    }

    try {
      // Filtrer les coordonnées valides
      const validCoords = this.rdvs
        .map(r => r.patient!)
        .filter(p => p.latitude && p.longitude && !isNaN(p.latitude) && !isNaN(p.longitude))
        .map(p => [p.longitude!, p.latitude!]);

      if (validCoords.length < 2) {
        this.optimizedRoute = null;
        return;
      }

      const coordsString = validCoords.map(coord => coord.join(',')).join(';');
      
      const response = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/driving/${coordsString}?` +
        `geometries=geojson&overview=full&steps=true&access_token=${environment.mapboxToken}`
      );

      if (!response.ok) throw new Error('API Mapbox error');

      const data = await response.json();

      if (data.routes?.length > 0) {
        const route = data.routes[0];
        const distance = route.distance / 1000; // km
        const duration = route.duration / 60; // minutes

        this.optimizedRoute = {
          distance,
          duration,
          coordinates: validCoords
        };

        this.updateRouteOnMap(route.geometry);
      }
    } catch (error) {
      console.error('Erreur lors du calcul de l\'itinéraire:', error);
      this.optimizedRoute = null;
    }
  }

  private updateRouteOnMap(routeGeometry: any): void {
    if (!this.map) return;

    const sourceId = 'route';
    const layerId = 'route-line';

    // Supprimer l'ancienne route si elle existe
    if (this.map.getLayer(layerId)) {
      this.map.removeLayer(layerId);
    }
    if (this.map.getSource(sourceId)) {
      this.map.removeSource(sourceId);
    }

    // Ajouter la nouvelle route
    this.map.addSource(sourceId, {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: routeGeometry
      }
    });

    this.map.addLayer({
      id: layerId,
      type: 'line',
      source: sourceId,
      layout: {
        'line-join': 'round',
        'line-cap': 'round'
      },
      paint: {
        'line-color': '#10b981',
        'line-width': 4,
        'line-opacity': 0.8
      }
    });
  }

  // === ACTIONS UTILISATEUR ===
  refreshData(): void {
    this.loadRendezVous();
  }

  recenterMap(): void {
    if (this.map && this.rdvs.length > 0) {
      const bounds = new mapboxgl.LngLatBounds();
      this.rdvs.forEach(rdv => {
        if (rdv.patient?.latitude && rdv.patient.longitude) {
          bounds.extend([rdv.patient.longitude, rdv.patient.latitude]);
        }
      });
      if (!bounds.isEmpty()) {
        this.map.fitBounds(bounds, { padding: 50, duration: 1000 });
      }
    }
  }

  toggleMapStyle(): void {
    if (this.map) {
      this.mapStyleIndex = (this.mapStyleIndex + 1) % this.mapStyles.length;
      this.map.setStyle(this.mapStyles[this.mapStyleIndex]);
      this.showToastMessage('Style de carte modifié', 'success');
    }
  }

  optimizeRoute(): void {
    this.tracerItineraire();
    this.showToastMessage('Itinéraire réoptimisé', 'success');
  }

  focusOnMap(rdv: RendezVous): void {
    if (this.map && rdv.patient?.latitude && rdv.patient.longitude) {
      this.map.flyTo({
        center: [rdv.patient.longitude, rdv.patient.latitude],
        zoom: 15,
        duration: 1500
      });
    }
  }

  exportTournee(): void {
    this.showToastMessage('Fonctionnalité d\'export bientôt disponible', 'warning');
  }

  shareTournee(): void {
    this.showToastMessage('Fonctionnalité de partage bientôt disponible', 'warning');
  }

  // === CALCULS ET MÉTRIQUES ===
  getTodaysAppointments(): number {
    const today = new Date().toDateString();
    return this.rdvs.filter(rdv => 
      new Date(rdv.dateHeure).toDateString() === today
    ).length;
  }

  calculateSavings(): number {
    if (!this.optimizedRoute) return 0;
    // Simulation d'économie basée sur l'optimisation
    return this.optimizedRoute.distance * 0.15; // 15% d'économie estimée
  }

  calculateEfficiency(): number {
    if (!this.optimizedRoute || this.rdvs.length < 2) return 0;
    // Calcul basique d'efficacité
    const baseEfficiency = 75; // Efficacité de base
    const distanceFactor = Math.min(this.optimizedRoute.distance / 10, 20); // Bonus distance
    const patientFactor = Math.min(this.rdvs.length * 2, 10); // Bonus nombre de patients
    return Math.min(baseEfficiency + distanceFactor + patientFactor, 95);
  }

  // === ACTIONS RDV ===
  private createNewRendezVous(date: string): void {
    this.showToastMessage(`Création de RDV pour ${date}`, 'success');
    // Implémentation réelle irait ici
  }

  private updateRendezVousDate(eventId: string, newDate: Date): void {
    this.showToastMessage('Date du RDV mise à jour', 'success');
    // Implémentation réelle irait ici
  }

  private editRendezVous(eventId: string): void {
    this.showToastMessage('Modification du RDV', 'warning');
    // Implémentation réelle irait ici
  }

  private updateRendezVousDuration(eventId: string, newStart: Date, newEnd: Date): void {
    this.showToastMessage('Durée du RDV mise à jour', 'success');
    // Implémentation réelle irait ici
  }

  private deleteRendezVous(eventId: string, patientName: string): void {
    this.showToastMessage(`RDV avec ${patientName} supprimé`, 'success');
    // Implémentation réelle irait ici
  }

  // === MODALS ===
  openModal(
    title: string, 
    message: string, 
    confirmCallback?: () => void,
    actions?: ModalAction[]
  ): void {
    this.modalTitle = title;
    this.modalMessage = message;
    this.modalConfirmCallback = confirmCallback || null;
    this.modalActions = actions || [];
    this.showModal = true;
  }

  closeModal(confirm: boolean): void {
    this.showModal = false;
    if (confirm && this.modalConfirmCallback) {
      this.modalConfirmCallback();
    }
    this.modalActions = [];
  }

  openMedicalModal(nom: string | undefined, patientId: number | undefined, date: string): void {
    this.medicalPatientName = nom ?? '';
    this.medicalPatientId = patientId ?? null;
    this.medicalDate = new Date(date).toLocaleDateString('fr-FR');
    this.showMedicalModal = true;
    this.showModal = false; // Fermer le modal générique
  }

  closeMedicalModal(confirm: boolean): void {
    this.showMedicalModal = false;
    if (confirm && this.medicalPatientId) {
      this.router.navigate(['/medical-dossier', this.medicalPatientId], {
        queryParams: { fromTournee: true }
      });
    }
  }

  // === TOAST MESSAGES ===
  private showToastMessage(message: string, type: 'success' | 'error' | 'warning' = 'success'): void {
    this.toastMessage = message;
    this.toastType = type;
    this.showToast = true;

    setTimeout(() => {
      this.showToast = false;
    }, 3000);
  }

  // === GESTION DES ERREURS ===
  private handleError(message: string): void {
    this.hasError = true;
    this.isLoading = false;
    console.error(message);
    
    this.openModal(
      '❌ Erreur',
      message + '\n\nVeuillez réessayer ou contacter le support.'
    );
  }

  // === MÉTHODES POUR LE TEMPLATE ===
  getRouteSummary(): string {
    if (!this.optimizedRoute) return 'Aucun itinéraire calculé';
    
    const distance = this.optimizedRoute.distance;
    const duration = this.optimizedRoute.duration;
    
    return `${distance.toFixed(1)} km • ${Math.ceil(duration)} min • ${this.rdvs.length} patients`;
  }

  

  // Méthodes améliorées pour le calendrier
 

  private getEventColor(date: Date): string {
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const hour = date.getHours();

    // Couleur basée sur l'urgence
    if (diffDays < 0) return '#6b7280'; // Passé
    if (diffDays === 0) return '#ef4444'; // Aujourd'hui - urgent
    if (diffDays <= 1) return '#f59e0b'; // Demain - important
    if (diffDays <= 3) return '#8b5cf6'; // Dans 3 jours
    if (diffDays <= 7) return '#3b82f6'; // Cette semaine
    
    // Couleur basée sur l'heure de la journée
    if (hour < 12) return '#10b981'; // Matin
    if (hour < 17) return '#06b6d4'; // Après-midi
    return '#6366f1'; // Soirée
  }

  private getEventPriority(date: Date): string {
    const now = new Date();
    const diffTime = date.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return 'low';
    if (diffDays === 0) return 'high';
    if (diffDays <= 2) return 'medium';
    return 'low';
  }

  private getEventStatus(date: Date): string {
    const now = new Date();
    if (date < now) return 'completed';
    if (date.getTime() - now.getTime() < 24 * 60 * 60 * 1000) return 'urgent';
    return 'scheduled';
  }

  // Gestion de la sélection de dates
  handleDateSelect(selectInfo: DateSelectArg): void {
    const title = `Nouveau rendez-vous`;
    const message = `Créer un nouveau rendez-vous le ${selectInfo.start.toLocaleDateString('fr-FR')} ?\n\nDébut: ${selectInfo.start.toLocaleString('fr-FR')}\nFin: ${selectInfo.end.toLocaleString('fr-FR')}`;
    
    this.openModal(title, message, () => {
      this.createNewRendezVous(selectInfo.start.toISOString());
    });
  }

  // Gestion du glisser-déposer améliorée
  onEventDrop(dropInfo: EventDropArg): void {
    const event = dropInfo.event;
    const oldDate = dropInfo.oldEvent.start!;
    const newDate = event.start!;
    
    this.openModal(
      '📅 Déplacement de rendez-vous',
      `Confirmez-vous le déplacement du rendez-vous avec ${event.title} ?\n\nAncienne date: ${oldDate.toLocaleString('fr-FR')}\nNouvelle date: ${newDate.toLocaleString('fr-FR')}`,
      () => {
        this.updateRendezVousDate(event.id, newDate);
        this.showToastMessage('Rendez-vous déplacé avec succès', 'success');
      }
    );
  }

  // Gestion du redimensionnement
  onEventResize(resizeInfo: any): void {
    const event = resizeInfo.event;
    const newStart = event.start!;
    const newEnd = event.end!;
    
    this.openModal(
      '⏱️ Modification de durée',
      `Confirmez-vous la modification de la durée du rendez-vous avec ${event.title} ?\n\nNouvelle plage: ${newStart.toLocaleString('fr-FR')} - ${newEnd.toLocaleString('fr-FR')}`,
      () => {
        this.updateRendezVousDuration(event.id, newStart, newEnd);
        this.showToastMessage('Durée du rendez-vous modifiée', 'success');
      }
    );
  }

  // Amélioration du rendu des événements
  onEventDidMount(info: any): void {
    const event = info.event;
    const element = info.el;
    
    // Ajouter des tooltips personnalisés
    element.title = `${event.title}\n${event.start?.toLocaleString('fr-FR')}\n${event.extendedProps.adresse}`;
    
    // Ajouter des badges de statut
    if (event.extendedProps.status === 'urgent') {
      const badge = document.createElement('span');
      badge.className = 'event-badge urgent';
      badge.textContent = 'URGENT';
      element.appendChild(badge);
    }
    
    // Animation d'entrée
    element.style.opacity = '0';
    element.style.transform = 'translateY(10px)';
    
    setTimeout(() => {
      element.style.transition = 'all 0.3s ease';
      element.style.opacity = '1';
      element.style.transform = 'translateY(0)';
    }, 100);
  }

  // Gestion du survol des événements
  onEventHover(info: EventHoveringArg): void {
    const element = info.el;
    element.style.transform = 'scale(1.02)';
    element.style.zIndex = '1000';
    element.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
  }

  onEventLeave(info: EventHoveringArg): void {
    const element = info.el;
    element.style.transform = 'scale(1)';
    element.style.zIndex = '';
    element.style.boxShadow = '';
  }

  // Gestion du changement de période
  onDatesSet(dateInfo: any): void {
    console.log('Période affichée:', dateInfo.start, dateInfo.end);
    // Vous pourriez charger les événements pour la période affichée ici
  }

  // Méthodes utilitaires pour le calendrier
  goToToday(): void {
    // Implémentation pour aller à aujourd'hui
    this.showToastMessage('Retour à aujourd\'hui', 'success');
  }

  changeView(viewName: string): void {
    this.calendarOptions.initialView = viewName;
    this.showToastMessage(`Vue changée: ${viewName}`, 'success');
  }

  printCalendar(): void {
    this.showToastMessage('Impression du calendrier', 'warning');
  }

  exportCalendar(): void {
    this.showToastMessage('Export du calendrier', 'success');
  }

  // Méthodes utilitaires pour les statistiques du calendrier
getThisWeekAppointments(): number {
  const now = new Date();
  const startOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 1));
  const endOfWeek = new Date(now.setDate(now.getDate() - now.getDay() + 7));
  
  return this.rdvs.filter(rdv => {
    const rdvDate = new Date(rdv.dateHeure);
    return rdvDate >= startOfWeek && rdvDate <= endOfWeek;
  }).length;
}

getUrgentAppointments(): number {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  
  return this.rdvs.filter(rdv => {
    const rdvDate = new Date(rdv.dateHeure);
    return rdvDate <= tomorrow && rdvDate >= now;
  }).length;
}

}

// Exposer le composant au global pour les popups Mapbox
declare global {
  interface Window {
    angularComponent?: TourneeOptimiseeComponent;
  }
}

// Attacher le composant à window pour les callbacks
window.angularComponent = this;