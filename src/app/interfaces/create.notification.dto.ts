import { Notification } from '../interfaces/notification';
export interface CreateNotificationDto {
  type: Notification['type'];
  titre: string;
  message: string;
  utilisateurId: string;
  lien?: string;
  data?: any;
}