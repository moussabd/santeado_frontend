import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'app-traitements',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './traitements.component.html',
  styleUrl: './traitements.component.css'
})
export class TraitementsComponent implements OnInit {
  @Input() form!: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    if (this.form) {
      // Initialiser les FormArrays s'ils n'existent pas
      if (!this.form.get('medicaments')) {
        this.form.addControl('medicaments', this.fb.array([]));
      }

      if (!this.form.get('soinsParamedicaux')) {
        this.form.addControl('soinsParamedicaux', this.fb.array([]));
      }

      if (!this.form.get('interventions')) {
        this.form.addControl('interventions', this.fb.array([]));
      }
    }
  }

  // Getters pour les FormArrays
  get medicaments(): FormArray {
    return this.form.get('medicaments') as FormArray;
  }

  get soinsParamedicaux(): FormArray {
    return this.form.get('soinsParamedicaux') as FormArray;
  }

  get interventions(): FormArray {
    return this.form.get('interventions') as FormArray;
  }

  // Méthodes d'ajout
  addMedicament(): void {
    const medicamentForm = this.fb.group({
      nom: ['', [Validators.required, Validators.minLength(2)]],
      posologie: ['', [Validators.minLength(2)]],
      voie: ['', [Validators.minLength(2)]],
      duree: [0, [Validators.min(0)]],
      commentaire: ['']
    });
    this.medicaments.push(medicamentForm);
    this.showNotification('success', 'Nouveau médicament', 'Médicament ajouté à la prescription');
  }

  addSoin(): void {
    const soinForm = this.fb.group({
      typeSoin: ['', [Validators.required, Validators.minLength(2)]],
      frequence: ['', [Validators.minLength(2)]],
      commentaire: ['']
    });
    this.soinsParamedicaux.push(soinForm);
    this.showNotification('success', 'Nouveau soin', 'Soin paramédical ajouté');
  }

  addIntervention(): void {
    const interventionForm = this.fb.group({
      nom: ['', [Validators.required, Validators.minLength(2)]],
      datePrevue: [''],
      objectif: ['', [Validators.minLength(2)]],
      commentaire: ['']
    });
    this.interventions.push(interventionForm);
    this.showNotification('success', 'Nouvelle intervention', 'Intervention chirurgicale ajoutée');
  }

  // Méthode de suppression
  removeEntry(array: FormArray, index: number): void {
    if (index >= 0 && index < array.length) {
      const removedItem = array.at(index).value;
      array.removeAt(index);
      
      let itemType = '';
      if (array === this.medicaments) itemType = 'médicament';
      else if (array === this.soinsParamedicaux) itemType = 'soin';
      else if (array === this.interventions) itemType = 'intervention';
      
      this.showNotification('info', `${itemType.charAt(0).toUpperCase() + itemType.slice(1)} supprimé`, `${removedItem.nom || 'Élément'} a été retiré`);
    }
  }

  // Actions globales
  clearAll(): void {
    const confirmation = confirm('Êtes-vous sûr de vouloir réinitialiser tous les traitements ? Cette action est irréversible.');
    
    if (confirmation) {
      this.medicaments.clear();
      this.soinsParamedicaux.clear();
      this.interventions.clear();
      this.showNotification('info', 'Formulaire réinitialisé', 'Tous les traitements ont été supprimés');
    }
  }

  validateForm(): void {
    const validation = this.validateTraitements();
    
    if (validation.isValid) {
      this.showNotification('success', 'Traitements validés', 'Tous les traitements sont valides');
    } else {
      this.showNotification('error', 'Données incomplètes', validation.errors.join(', '));
    }
  }

  private validateTraitements(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validation des médicaments
    this.medicaments.controls.forEach((med, index) => {
      if (!med.get('nom')?.value?.trim()) {
        errors.push(`Médicament #${index + 1} : nom manquant`);
      }
    });

    // Validation des soins paramédicaux
    this.soinsParamedicaux.controls.forEach((soin, index) => {
      if (!soin.get('typeSoin')?.value?.trim()) {
        errors.push(`Soin #${index + 1} : type de soin manquant`);
      }
    });

    // Validation des interventions
    this.interventions.controls.forEach((inter, index) => {
      if (!inter.get('nom')?.value?.trim()) {
        errors.push(`Intervention #${index + 1} : nom manquant`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors
    };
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

  // Méthodes pour les statistiques
  getCompletionStats(): { total: number; completed: number; percentage: number } {
    const totalFields = 3; // Nombre total de sections
    let completedFields = 0;

    // Compter les sections qui ont au moins un élément
    if (this.medicaments.length > 0) completedFields++;
    if (this.soinsParamedicaux.length > 0) completedFields++;
    if (this.interventions.length > 0) completedFields++;

    return {
      total: totalFields,
      completed: completedFields,
      percentage: Math.round((completedFields / totalFields) * 100)
    };
  }

  // Méthode pour obtenir un résumé des données
  getDataSummary(): { [key: string]: number } {
    return {
      'Médicaments': this.medicaments.length,
      'Soins paramédicaux': this.soinsParamedicaux.length,
      'Interventions': this.interventions.length
    };
  }

  // Méthode pour vérifier si le formulaire a des données
  hasData(): boolean {
    return this.medicaments.length > 0 || this.soinsParamedicaux.length > 0 || this.interventions.length > 0;
  }
}