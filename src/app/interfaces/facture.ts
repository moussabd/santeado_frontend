import { Paiement } from "./paiement";

export interface Facture {
  id: number;
  numero: string;
  dateEmission: string; // ISO string
  urlPdf?: string;

  // Montant total de la facture
  montant: number;

  // Liste des paiements
  paiement: Paiement;
  etatPaiement?: 'EN_ATTENTE' | 'SUCCES' | 'ECHEC' | 'PARTIEL';
  // Champs UI calculés/assistés
  montantASolder?: number;
  montantTotal?: number;
  methode?: 'Wave' | 'Orange Money';

}