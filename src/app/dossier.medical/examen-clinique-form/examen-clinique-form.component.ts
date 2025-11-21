import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';

interface SigneVital {
  label: string;
  control: string;
  type: string;
}

@Component({
  selector: 'app-examen-clinique-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './examen-clinique-form.component.html',
  styleUrl: './examen-clinique-form.component.css'
})
export class ExamenCliniqueFormComponent implements OnInit {
  @Input() form!: FormGroup;

  chipInputControl = new FormControl('');

  signesVitaux: SigneVital[] = [
    { label: 'Poids (kg)', control: 'poids', type: 'number' },
    { label: 'Taille (cm)', control: 'taille', type: 'number' },
    { label: 'Tension artérielle', control: 'tensionArterielle', type: 'text' },
    { label: 'Température (°C)', control: 'temperature', type: 'number' },
    { label: 'Fréquence cardiaque', control: 'frequenceCardiaque', type: 'number' },
    { label: 'Saturation O₂ (%)', control: 'saturationOxygene', type: 'number' },
    { label: 'Fréquence respiratoire', control: 'frequenceRespiratoire', type: 'number' },
    { label: 'Glycémie (mg/dL)', control: 'glycemie', type: 'number' }
  ];

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    // Initialiser les signes vitaux
    this.signesVitaux.forEach(signe => {
      if (!this.form.get(signe.control)) {
        this.form.addControl(signe.control, this.fb.control(''));
      }
    });

    // Initialiser les FormArrays
    if (!this.form.get('bilanPhysique')) {
      this.form.addControl('bilanPhysique', this.fb.array([]));
    }

    if (!this.form.get('observations')) {
      this.form.addControl('observations', this.fb.array([]));
    }
  }

  // Getters pour les FormArrays
  get bilanPhysique(): FormArray {
    return this.form.get('bilanPhysique') as FormArray;
  }

  get observations(): FormArray {
    return this.form.get('observations') as FormArray;
  }

  // Méthodes pour le bilan physique
  addBilanPhysique(): void {
    const last = this.bilanPhysique.at(this.bilanPhysique.length - 1);

    // Vérifier si le dernier élément est vide
    if (last && (!last.value.partie?.trim() || !last.value.observation?.trim())) {
      this.showNotification('warning', 'Champs requis', 'Veuillez remplir les champs du bilan actuel avant d\'en ajouter un nouveau');
      return;
    }

    const bilanGroup = this.fb.group({
      partie: [''],
      observation: ['']
    });
    
    this.bilanPhysique.push(bilanGroup);
    this.showNotification('success', 'Nouveau bilan', 'Nouvel élément d\'examen physique ajouté');
  }

  removeBilanPhysique(index: number): void {
    if (this.bilanPhysique.length > 1) {
      this.bilanPhysique.removeAt(index);
      this.showNotification('info', 'Élément supprimé', 'Élément d\'examen physique retiré');
    } else {
      this.showNotification('warning', 'Action impossible', 'Au moins un élément d\'examen physique doit être présent');
    }
  }

  // Méthodes pour les observations
  handleObservationInput(event: KeyboardEvent): void {
    const value = this.chipInputControl.value?.trim();

    if ((event.key === 'Enter' || event.key === 'Tab') && value) {
      this.addObservation(value);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      this.chipInputControl.reset();
    }
  }

  addObservationFromClick(): void {
    const value = this.chipInputControl.value?.trim();
    if (value) {
      this.addObservation(value);
    }
  }

  private addObservation(value: string): void {
    // Vérifier les doublons (insensible à la casse)
    const exists = this.observations.controls.some(control => 
      control.value.toLowerCase() === value.toLowerCase()
    );

    if (exists) {
      this.showNotification('warning', 'Doublon', 'Cette observation existe déjà');
      return;
    }

    this.observations.push(this.fb.control(value));
    this.chipInputControl.reset();
    this.showNotification('success', 'Observation ajoutée', 'Nouvelle observation enregistrée');
  }

  removeObservation(index: number): void {
    const removedValue = this.observations.at(index).value;
    this.observations.removeAt(index);
    this.showNotification('info', 'Observation retirée', `"${removedValue}" a été supprimé`);
  }

  // Méthodes utilitaires pour le template
  getSigneVitauxIcon(control: string): string {
    const icons: { [key: string]: string } = {
      'poids': 'bi-speedometer2 text-blue-500',
      'taille': 'bi-rulers text-green-500',
      'tensionArterielle': 'bi-heart-pulse text-red-500',
      'temperature': 'bi-thermometer text-orange-500',
      'frequenceCardiaque': 'bi-heart text-pink-500',
      'saturationOxygene': 'bi-lungs text-purple-500',
      'frequenceRespiratoire': 'bi-wind text-teal-500',
      'glycemie': 'bi-droplet text-yellow-500'
    };
    return icons[control] || 'bi-clipboard-plus text-gray-500';
  }

  getPlaceholder(control: string): string {
    const placeholders: { [key: string]: string } = {
      'poids': 'Ex: 70',
      'taille': 'Ex: 175',
      'tensionArterielle': 'Ex: 120/80',
      'temperature': 'Ex: 37.2',
      'frequenceCardiaque': 'Ex: 72',
      'saturationOxygene': 'Ex: 98',
      'frequenceRespiratoire': 'Ex: 16',
      'glycemie': 'Ex: 95'
    };
    return placeholders[control] || 'Saisir la valeur';
  }

  // Actions globales
  clearAll(): void {
    const confirmation = confirm('Êtes-vous sûr de vouloir réinitialiser tout l\'examen clinique ? Cette action est irréversible.');
    
    if (confirmation) {
      this.bilanPhysique.clear();
      this.observations.clear();
      this.chipInputControl.reset();
      this.form.reset();
      
      // Réinitialiser les FormArrays vides
      this.addBilanPhysique(); // Ajouter un élément vide pour le bilan physique
      
      this.showNotification('info', 'Formulaire réinitialisé', 'Tous les champs ont été réinitialisés');
    }
  }

  validateForm(): void {
    const validation = this.validateExamenClinique();
    
    if (validation.isValid) {
      this.showNotification('success', 'Examen validé', 'L\'examen clinique est complet et valide');
    } else {
      this.showNotification('error', 'Données manquantes', validation.errors.join(', '));
    }
  }

  private validateExamenClinique(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Vérifier les signes vitaux essentiels
    const vitalSigns = ['poids', 'taille', 'tensionArterielle', 'temperature'];
    vitalSigns.forEach(sign => {
      if (!this.form.get(sign)?.value) {
        errors.push(`${this.getSigneLabel(sign)} non renseigné`);
      }
    });

    // Vérifier le bilan physique
    if (this.bilanPhysique.length === 0) {
      errors.push('Aucun élément d\'examen physique saisi');
    } else {
      this.bilanPhysique.controls.forEach((bilan, index) => {
        if (!bilan.value.partie?.trim() || !bilan.value.observation?.trim()) {
          errors.push(`Bilan physique #${index + 1} incomplet`);
        }
      });
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  private getSigneLabel(control: string): string {
    const signe = this.signesVitaux.find(s => s.control === control);
    return signe?.label || control;
  }

  // Système de notification cohérent
  private showNotification(type: 'success' | 'info' | 'warning' | 'error', title: string, message: string, duration = 4000): void {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 z-50 p-4 rounded-xl shadow-lg border ${
      type === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
      type === 'info' ? 'bg-blue-50 border-blue-200 text-blue-800' :
      type === 'warning' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
      'bg-red-50 border-red-200 text-red-800'
    }`;
    
    notification.innerHTML = `
      <div class="flex items-center gap-3">
        <i class="bi ${
          type === 'success' ? 'bi-check-circle text-green-500' :
          type === 'info' ? 'bi-info-circle text-blue-500' :
          type === 'warning' ? 'bi-exclamation-triangle text-yellow-500' :
          'bi-x-circle text-red-500'
        } text-xl"></i>
        <div>
          <p class="font-semibold">${title}</p>
          <p class="text-sm">${message}</p>
        </div>
        <button class="ml-4 text-gray-500 hover:text-gray-700" onclick="this.parentElement.parentElement.remove()">
          <i class="bi bi-x text-lg"></i>
        </button>
      </div>
    `;

    document.body.appendChild(notification);

    // Auto-suppression après la durée
    setTimeout(() => {
      if (notification.parentElement) {
        notification.remove();
      }
    }, duration);
  }

  // Méthodes pour les statistiques (optionnel)
  getCompletionStats(): { total: number; completed: number; percentage: number } {
    const totalFields = this.signesVitaux.length + (this.bilanPhysique.length > 0 ? 1 : 0) + (this.observations.length > 0 ? 1 : 0);
    let completedFields = 0;

    // Signes vitaux remplis
    completedFields += this.signesVitaux.filter(signe => 
      this.form.get(signe.control)?.value
    ).length;

    // Bilan physique rempli
    if (this.bilanPhysique.length > 0) {
      completedFields += 1;
    }

    // Observations remplies
    if (this.observations.length > 0) {
      completedFields += 1;
    }

    return {
      total: totalFields,
      completed: completedFields,
      percentage: Math.round((completedFields / totalFields) * 100)
    };
  }
}