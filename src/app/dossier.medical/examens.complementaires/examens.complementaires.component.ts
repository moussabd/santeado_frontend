import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

export interface ExamensComplementaires {
  analysesSanguines?: { nom: string; valeur: string }[];
  analysesUrines?: { nom: string; valeur: string }[];
  testsSpeciaux?: { nom: string; valeur: string }[];
  radiographies?: string[];
  echographies?: string[];
  irm?: string[];
  scanners?: string[];
}

@Component({
  selector: 'app-examens-complementaires',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './examens.complementaires.component.html',
  styleUrl: './examens.complementaires.component.css'
})
export class ExamensComplementairesComponent implements OnInit {
  @Input() form!: FormGroup;

  // Inputs indépendants pour les simples entrées (texte)
  radioInputControl = new FormControl('');
  echoInputControl = new FormControl('');
  irmInputControl = new FormControl('');
  scannerInputControl = new FormControl('');

  // Configuration des suggestions pour chaque type
  readonly suggestions = {
    analysesSanguines: [
      { nom: 'Glycémie à jeun', valeur: 'mmol/L' },
      { nom: 'Créatinine', valeur: 'μmol/L' },
      { nom: 'CRP', valeur: 'mg/L' },
      { nom: 'NFS', valeur: 'cellules/μL' },
      { nom: 'TSH', valeur: 'mUI/L' }
    ],
    analysesUrines: [
      { nom: 'Leucocytes', valeur: 'Négatif' },
      { nom: 'Nitrites', valeur: 'Négatif' },
      { nom: 'Protéines', valeur: 'Négatif' },
      { nom: 'Glucose', valeur: 'Négatif' }
    ],
    testsSpeciaux: [
      { nom: 'PCR COVID-19', valeur: 'Négatif' },
      { nom: 'Test de grossesse', valeur: 'Négatif' },
      { nom: 'Test VIH', valeur: 'Négatif' }
    ]
  };

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  private initializeForm(): void {
    if (this.form) {
      // Champs avec clé/valeur (paires nom/valeur)
      ['analysesSanguines', 'analysesUrines', 'testsSpeciaux'].forEach(field => {
        if (!this.form.get(field)) {
          this.form.addControl(field, this.fb.array([]));
        }
      });

      // Champs simples (liste de chaînes)
      ['radiographies', 'echographies', 'irm', 'scanners'].forEach(field => {
        if (!this.form.get(field)) {
          this.form.addControl(field, this.fb.array([]));
        }
      });
    }
  }

  // Helpers
  getArray(fieldName: string): FormArray {
    return this.form.get(fieldName) as FormArray;
  }

  // 🔹 Ajout pour paires clé/valeur
  addPair(fieldName: string): void {
    this.getArray(fieldName).push(
      this.fb.group({
        nom: ['', [Validators.required, Validators.minLength(2)]],
        valeur: ['', [Validators.required, Validators.minLength(1)]]
      })
    );
    
    this.showNotification('success', 'Nouvel élément', `Nouvelle paire ajoutée à ${this.getFieldLabel(fieldName)}`);
  }

  removePair(fieldName: string, index: number): void {
    const removedItem = this.getArray(fieldName).at(index).value;
    this.getArray(fieldName).removeAt(index);
    this.showNotification('info', 'Élément supprimé', `${removedItem.nom} retiré de ${this.getFieldLabel(fieldName)}`);
  }

  // 🔹 Ajout pour simples entrées
  addSimpleEntry(event: KeyboardEvent, control: FormControl, array: FormArray): void {
    const value = control.value?.trim();
    if ((event.key === 'Enter' || event.key === 'Tab') && value) {
      this.addSimpleEntryToArray(value, array, control);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      control.reset();
    }
  }

  addEntryFromClick(control: FormControl, array: FormArray): void {
    const value = control.value?.trim();
    if (value) {
      this.addSimpleEntryToArray(value, array, control);
    }
  }

  private addSimpleEntryToArray(value: string, array: FormArray, control: FormControl): void {
    // Vérifier les doublons (insensible à la casse)
    const exists = array.controls.some(c => 
      c.value.toLowerCase() === value.toLowerCase()
    );

    if (exists) {
      this.showNotification('warning', 'Doublon', 'Cet examen existe déjà dans la liste');
      return;
    }

    array.push(this.fb.control(value, [Validators.required, Validators.minLength(2)]));
    control.reset();
    this.showNotification('success', 'Examen ajouté', 'Nouvel examen enregistré');
  }

  removeSimpleEntry(array: FormArray, index: number): void {
    const removedValue = array.at(index).value;
    array.removeAt(index);
    this.showNotification('info', 'Examen retiré', `"${removedValue}" a été supprimé`);
  }

  // Méthodes utilitaires pour le template
  private getFieldLabel(fieldName: string): string {
    const labels: { [key: string]: string } = {
      'analysesSanguines': 'Analyses Sanguines',
      'analysesUrines': 'Analyses Urinaires',
      'testsSpeciaux': 'Tests Spéciaux',
      'radiographies': 'Radiographies',
      'echographies': 'Échographies',
      'irm': 'IRM',
      'scanners': 'Scanners'
    };
    return labels[fieldName] || fieldName;
  }

  // Actions globales
  clearAll(): void {
    const confirmation = confirm('Êtes-vous sûr de vouloir réinitialiser tous les examens complémentaires ? Cette action est irréversible.');
    
    if (confirmation) {
      // Vider tous les FormArrays
      ['analysesSanguines', 'analysesUrines', 'testsSpeciaux', 'radiographies', 'echographies', 'irm', 'scanners']
        .forEach(field => this.getArray(field).clear());
      
      // Réinitialiser les contrôles d'entrée
      this.radioInputControl.reset();
      this.echoInputControl.reset();
      this.irmInputControl.reset();
      this.scannerInputControl.reset();
      
      this.showNotification('info', 'Formulaire réinitialisé', 'Tous les examens ont été supprimés');
    }
  }

  validateForm(): void {
    const validation = this.validateExamens();
    
    if (validation.isValid) {
      this.showNotification('success', 'Examens validés', 'Tous les examens complémentaires sont valides');
    } else {
      this.showNotification('error', 'Données incomplètes', validation.errors.join(', '));
    }
  }

  private validateExamens(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Vérifier les paires nom/valeur
    ['analysesSanguines', 'analysesUrines', 'testsSpeciaux'].forEach(field => {
      const array = this.getArray(field);
      array.controls.forEach((group, index) => {
        const nom = group.get('nom')?.value;
        const valeur = group.get('valeur')?.value;
        
        if (!nom?.trim() || !valeur?.trim()) {
          errors.push(`${this.getFieldLabel(field)} #${index + 1} incomplet`);
        }
      });
    });

    // Vérifier les entrées simples
    ['radiographies', 'echographies', 'irm', 'scanners'].forEach(field => {
      const array = this.getArray(field);
      array.controls.forEach((control, index) => {
        if (!control.value?.trim()) {
          errors.push(`${this.getFieldLabel(field)} #${index + 1} vide`);
        }
      });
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

  // Méthodes pour les statistiques (optionnel)
  getCompletionStats(): { total: number; completed: number; percentage: number } {
    const totalFields = 7; // Nombre total de sections
    let completedFields = 0;

    // Compter les sections qui ont au moins un élément
    ['analysesSanguines', 'analysesUrines', 'testsSpeciaux', 'radiographies', 'echographies', 'irm', 'scanners']
      .forEach(field => {
        if (this.getArray(field).length > 0) {
          completedFields++;
        }
      });

    return {
      total: totalFields,
      completed: completedFields,
      percentage: Math.round((completedFields / totalFields) * 100)
    };
  }

  // Méthode pour obtenir un résumé des données
  getDataSummary(): { [key: string]: number } {
    const summary: { [key: string]: number } = {};
    ['analysesSanguines', 'analysesUrines', 'testsSpeciaux', 'radiographies', 'echographies', 'irm', 'scanners']
      .forEach(field => {
        summary[this.getFieldLabel(field)] = this.getArray(field).length;
      });
    return summary;
  }

  // Méthode pour vérifier si le formulaire a des données
  hasData(): boolean {
    return ['analysesSanguines', 'analysesUrines', 'testsSpeciaux', 'radiographies', 'echographies', 'irm', 'scanners']
      .some(field => this.getArray(field).length > 0);
  }
}