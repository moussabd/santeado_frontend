import { Patient } from "./patient";
import { ProSante } from "./pro-sante";


export interface Paiement {
  id: number;
  montant: number;
  methode: string; // Wave, Orange Money, etc.
  statut: string;  // EN_ATTENTE, SUCCES, ECHEC, etc.
  reference?: string;
  datePaiement: string; // ISO string
  patient: Patient;
  professionnel: ProSante;
}