export interface Notification {
  id: string;
  type: 'RDV_CONFIRME' | 'DOSSIER_MEDICAL' | 'RAPPEL_RDV' | 'AUTRE' | 'SYSTEME';
  titre: string;
  message: string;
  utilisateurId: string;
  lien?: string;
  dateCreation: Date;
  lu: boolean;
  data?: any; // Données supplémentaires
}