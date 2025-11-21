import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Client, Message} from '@stomp/stompjs';
import { catchError, map, Observable, of, Subject, throwError } from 'rxjs';
import SockJS from 'sockjs-client';
import { CreateNotificationDto } from '../../interfaces/create.notification.dto';
import { Notification } from '../../interfaces/notification';
import { AuthService } from '../auth/auth.service';
@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private apiUrl = 'http://localhost:8080/api/notifications';
  private notificationsKey = 'user_notifications';

  // Notifications mockées pour le développement
  private mockNotifications: Notification[] = [
    {
      id: '1',
      type: 'RDV_CONFIRME',
      titre: 'Rendez-vous confirmé',
      message: 'Votre rendez-vous avec le Dr. Martin a été confirmé pour le 15 décembre 2024',
      utilisateurId: '1',
      lien: '/rdv',
      dateCreation: new Date('2024-12-10T10:30:00'),
      lu: false
    },
    {
      id: '2',
      type: 'DOSSIER_MEDICAL',
      titre: 'Dossier médical à compléter',
      message: 'Veuillez compléter votre dossier médical avant votre prochain rendez-vous',
      utilisateurId: '1',
      lien: '/dossiers-historique',
      dateCreation: new Date('2024-12-09T14:20:00'),
      lu: false
    },
    {
      id: '3',
      type: 'RAPPEL_RDV',
      titre: 'Rappel de rendez-vous',
      message: 'Rappel : Vous avez un rendez-vous demain à 14h00 avec le Dr. Martin',
      utilisateurId: '1',
      lien: '/rdv',
      dateCreation: new Date('2024-12-14T09:00:00'),
      lu: true
    }
  ];

  constructor(
    private http: HttpClient,
    private authService: AuthService
  ) {}

  /**
   * Récupère toutes les notifications de l'utilisateur connecté
   */
  getNotifications(): Observable<Notification[]> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return of([]);
    }

    // En production, utiliser l'API réelle
    return this.http.get<Notification[]>(`${this.apiUrl}/user/${currentUser.id}`).pipe(
      catchError(() => {
        // Fallback sur les données mockées en cas d'erreur
        console.warn('API non disponible, utilisation des données mockées');
        const userNotifications = this.mockNotifications.filter(
          notif => notif.utilisateurId === currentUser.id
        );
        return of(userNotifications.sort((a, b) => 
          new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime()
        ));
      }),
      map(notifications => 
        notifications.sort((a, b) => 
          new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime()
        )
      )
    );
  }

  /**
   * Récupère les notifications non lues
   */
  getUnreadNotifications(): Observable<Notification[]> {
    return this.getNotifications().pipe(
      map(notifications => notifications.filter(notif => !notif.lu))
    );
  }

  /**
   * Crée une nouvelle notification
   */
  createNotification(notificationDto: CreateNotificationDto): Observable<Notification> {
    const newNotification: Notification = {
      ...notificationDto,
      id: this.generateId(),
      dateCreation: new Date(),
      lu: false
    };

    // En production, utiliser l'API réelle
    return this.http.post<Notification>(this.apiUrl, newNotification).pipe(
      catchError(() => {
        // En cas d'erreur, ajouter à la liste mockée
        this.mockNotifications.unshift(newNotification);
        console.warn('API non disponible, notification ajoutée localement');
        return of(newNotification);
      })
    );
  }

  /**
   * Marque une notification comme lue
   */
  markAsRead(notificationId: string): Observable<void> {
    // En production, utiliser l'API réelle
    return this.http.patch<void>(`${this.apiUrl}/${notificationId}/read`, {}).pipe(
      catchError(() => {
        // Mettre à jour localement en cas d'erreur
        const notification = this.mockNotifications.find(n => n.id === notificationId);
        if (notification) {
          notification.lu = true;
        }
        console.warn('API non disponible, notification marquée comme lue localement');
        return of(void 0);
      })
    );
  }

  /**
   * Marque toutes les notifications comme lues
   */
  markAllAsRead(): Observable<void> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return of(void 0);
    }

    // En production, utiliser l'API réelle
    return this.http.patch<void>(`${this.apiUrl}/user/${currentUser.id}/read-all`, {}).pipe(
      catchError(() => {
        // Mettre à jour localement en cas d'erreur
        this.mockNotifications.forEach(notif => {
          if (notif.utilisateurId === currentUser.id) {
            notif.lu = true;
          }
        });
        console.warn('API non disponible, toutes les notifications marquées comme lues localement');
        return of(void 0);
      })
    );
  }

  /**
   * Supprime une notification
   */
  deleteNotification(notificationId: string): Observable<void> {
    // En production, utiliser l'API réelle
    return this.http.delete<void>(`${this.apiUrl}/${notificationId}`).pipe(
      catchError(() => {
        // Supprimer localement en cas d'erreur
        this.mockNotifications = this.mockNotifications.filter(n => n.id !== notificationId);
        console.warn('API non disponible, notification supprimée localement');
        return of(void 0);
      })
    );
  }

  /**
   * Récupère le nombre de notifications non lues
   */
  getUnreadCount(): Observable<number> {
    return this.getUnreadNotifications().pipe(
      map(notifications => notifications.length)
    );
  }

  /**
   * Crée une notification de confirmation de rendez-vous
   */
  createRdvConfirmation(proSante: any, dateRdv: string, heureRdv: string): Observable<Notification> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return throwError(() => new Error('Utilisateur non connecté'));
    }

    const notificationDto: CreateNotificationDto = {
      type: 'RDV_CONFIRME',
      titre: 'Rendez-vous confirmé',
      message: `Votre rendez-vous avec le Dr. ${proSante.prenom} ${proSante.nom} est confirmé pour le ${this.formatDate(dateRdv)} à ${heureRdv}`,
      utilisateurId: currentUser.id,
      lien: '/rdv',
      data: {
        proSanteId: proSante.id,
        dateRdv: dateRdv,
        heureRdv: heureRdv
      }
    };

    return this.createNotification(notificationDto);
  }

  /**
   * Crée une notification de rappel de dossier médical
   */
  createDossierMedicalRappel(): Observable<Notification> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return throwError(() => new Error('Utilisateur non connecté'));
    }

    const notificationDto: CreateNotificationDto = {
      type: 'DOSSIER_MEDICAL',
      titre: 'Dossier médical à compléter',
      message: 'Veuillez compléter votre dossier médical pour une meilleure prise en charge',
      utilisateurId: currentUser.id,
      lien: '/dossiers-historique'
    };

    return this.createNotification(notificationDto);
  }

  /**
   * Crée une notification de rappel de rendez-vous
   */
  createRappelRdv(proSante: any, dateRdv: string, heureRdv: string): Observable<Notification> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return throwError(() => new Error('Utilisateur non connecté'));
    }

    const notificationDto: CreateNotificationDto = {
      type: 'RAPPEL_RDV',
      titre: 'Rappel de rendez-vous',
      message: `Rappel : Vous avez un rendez-vous demain avec le Dr. ${proSante.prenom} ${proSante.nom} à ${heureRdv}`,
      utilisateurId: currentUser.id,
      lien: '/rdv',
      data: {
        proSanteId: proSante.id,
        dateRdv: dateRdv,
        heureRdv: heureRdv
      }
    };

    return this.createNotification(notificationDto);
  }

  /**
   * Génère un ID unique pour les notifications mockées
   */
  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  /**
   * Formate une date pour l'affichage
   */
  private formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  /**
   * Nettoie les anciennes notifications (pour la démo)
   */
  clearMockNotifications(): void {
    const currentUser = this.authService.getUser();
    if (currentUser) {
      this.mockNotifications = this.mockNotifications.filter(
        notif => notif.utilisateurId !== currentUser.id
      );
    }
  }

  /**
   * Simule la réception de nouvelles notifications (pour la démo)
   */
  simulateNewNotification(type: Notification['type'] = 'SYSTEME'): Observable<Notification> {
    const currentUser = this.authService.getUser();
    if (!currentUser) {
      return throwError(() => new Error('Utilisateur non connecté'));
    }

    const messages: Record<Notification['type'], { titre: string; message: string }> = {
      SYSTEME: {
        titre: 'Nouvelle fonctionnalité',
        message: 'Découvrez la nouvelle fonctionnalité de prise de rendez-vous en ligne !'
      },
      RDV_CONFIRME: {
        titre: 'Nouveau rendez-vous',
        message: 'Un nouveau créneau est disponible avec le Dr. Dubois'
      },
      DOSSIER_MEDICAL: {
        titre: 'Mise à jour requise',
        message: 'Votre dossier médical nécessite une mise à jour'
      },
      RAPPEL_RDV: {
        titre: 'Rappel de rendez-vous',
        message: 'N\'oubliez pas votre rendez-vous à venir !'
      },
      AUTRE: {
        titre: 'Notification',
        message: 'Vous avez une nouvelle notification.'
      }
    };

    const notificationDto: CreateNotificationDto = {
      type: type,
      titre: messages[type].titre,
      message: messages[type].message,
      utilisateurId: currentUser.id,
      lien: '/'
    };

    return this.createNotification(notificationDto);
  }
}