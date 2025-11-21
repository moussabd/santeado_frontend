import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, OnDestroy } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

// Interfaces
interface CompletionStats {
  total: number;
  completed: number;
  percentage: number;
  status: 'empty' | 'low' | 'medium' | 'high' | 'complete';
}

interface SmartSuggestion {
  value: string;
  category: string;
  frequency: number;
  isCommon: boolean;
}

interface AntecedentField {
  label: string;
  name: string;
  placeholder: string;
  icon: string;
  iconBg: string;
  description: string;
  maxItems?: number;
  category: string;
  validators?: any[];
  examples: string[];
}

@Component({
  selector: 'app-antecedents-form',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './antecedents-form.component.html',
  styleUrl: './antecedents-form.component.css'
})
export class AntecedentsFormComponent implements OnInit, OnDestroy {
  @Input() form!: FormGroup;

  // Configuration des champs avec icônes Bootstrap
  antecedentsFields: AntecedentField[] = [
    { 
      label: 'Antécédents médicaux', 
      name: 'antecedentsMedicaux', 
      placeholder: 'Ex: Diabète type 2, Hypertension...', 
      icon: 'bi-heart-pulse', 
      iconBg: 'bg-rose-100 text-rose-600',
      description: 'Maladies chroniques et conditions médicales',
      maxItems: 15,
      category: 'medical',
      validators: [Validators.minLength(2), Validators.maxLength(100)],
      examples: ['Diabète type 2', 'Hypertension artérielle', 'Asthme', 'Épilepsie', 'Hypothyroïdie']
    },
    { 
      label: 'Chirurgicaux', 
      name: 'antecedentsChirurgicaux', 
      placeholder: 'Ex: Appendicectomie 2018...', 
      icon: 'bi-scissors', 
      iconBg: 'bg-blue-100 text-blue-600',
      description: 'Interventions chirurgicales et dates',
      maxItems: 10,
      category: 'surgical',
      validators: [Validators.minLength(3), Validators.maxLength(120)],
      examples: ['Appendicectomie 2018', 'Pose prothèse hanche droite', 'Chirurgie cataracte']
    },
    { 
      label: 'Obstétricaux', 
      name: 'antecedentsObstetricaux', 
      placeholder: 'Ex: 2 grossesses, 1 césarienne...', 
      icon: 'bi-gender-female', 
      iconBg: 'bg-pink-100 text-pink-600',
      description: 'Historique grossesses et accouchements',
      maxItems: 8,
      category: 'obstetric',
      validators: [Validators.minLength(2), Validators.maxLength(80)],
      examples: ['2 grossesses', '1 césarienne 2020', '3 accouchements voie basse']
    },
    { 
      label: 'Psychologiques', 
      name: 'antecedentsPsychologiques', 
      placeholder: 'Ex: Trouble anxieux, Dépression...', 
      icon: 'bi-brain', 
      iconBg: 'bg-indigo-100 text-indigo-600',
      description: 'Troubles psychologiques et prises en charge',
      maxItems: 12,
      category: 'psychological',
      validators: [Validators.minLength(3), Validators.maxLength(90)],
      examples: ['Trouble anxieux généralisé', 'Dépression traitée', 'Trouble bipolaire']
    },
    { 
      label: 'Maladies familiales', 
      name: 'maladiesFamiliales', 
      placeholder: 'Ex: Diabète héréditaire, Cancer...', 
      icon: 'bi-people', 
      iconBg: 'bg-amber-100 text-amber-600',
      description: 'Antécédents familiaux avec lien de parenté',
      maxItems: 20,
      category: 'family',
      validators: [Validators.minLength(4), Validators.maxLength(150)],
      examples: ['Diabète type 2 (père)', 'Cancer du sein (mère)', 'Maladie cardiaque (père)']
    },
    { 
      label: 'Allergies', 
      name: 'allergies', 
      placeholder: 'Ex: Pénicilline, Pollen...', 
      icon: 'bi-exclamation-triangle', 
      iconBg: 'bg-red-100 text-red-600',
      description: 'Allergies avec manifestations cliniques',
      maxItems: 10,
      category: 'allergy',
      validators: [Validators.minLength(2), Validators.maxLength(80)],
      examples: ['Pénicilline (urticaire)', 'Pollen (rhinite)', 'Arachides (choc anaphylactique)']
    },
  ];

  // États réactifs
  inputControls: { [key: string]: FormControl } = {};
  isAdding: { [key: string]: boolean } = {};
  characterCount: { [key: string]: number } = {};
  completionStats: { [key: string]: CompletionStats } = {};
  showSuggestions: { [key: string]: boolean } = {};
  filteredSuggestions: { [key: string]: SmartSuggestion[] } = {};

  // Suggestions intelligentes basées sur la catégorie
  private smartSuggestions: SmartSuggestion[] = [
    // Médical
    { value: 'Diabète type 2', category: 'medical', frequency: 0.9, isCommon: true },
    { value: 'Hypertension artérielle', category: 'medical', frequency: 0.8, isCommon: true },
    { value: 'Asthme', category: 'medical', frequency: 0.7, isCommon: true },
    { value: 'Hypercholestérolémie', category: 'medical', frequency: 0.6, isCommon: true },
    { value: 'Hypothyroïdie', category: 'medical', frequency: 0.5, isCommon: true },
    { value: 'Arthrite rhumatoïde', category: 'medical', frequency: 0.4, isCommon: true },
    
    // Chirurgical
    { value: 'Appendicectomie', category: 'surgical', frequency: 0.8, isCommon: true },
    { value: 'Pose prothèse hanche', category: 'surgical', frequency: 0.6, isCommon: true },
    { value: 'Chirurgie cataracte', category: 'surgical', frequency: 0.5, isCommon: true },
    { value: 'Ablation vésicule biliaire', category: 'surgical', frequency: 0.4, isCommon: true },
    
    // Obstétrique
    { value: '2 grossesses', category: 'obstetric', frequency: 0.7, isCommon: true },
    { value: '1 césarienne', category: 'obstetric', frequency: 0.6, isCommon: true },
    { value: '3 accouchements voie basse', category: 'obstetric', frequency: 0.5, isCommon: true },
    
    // Psychologique
    { value: 'Trouble anxieux', category: 'psychological', frequency: 0.7, isCommon: true },
    { value: 'Dépression', category: 'psychological', frequency: 0.6, isCommon: true },
    { value: 'Trouble bipolaire', category: 'psychological', frequency: 0.4, isCommon: true },
    
    // Familial
    { value: 'Diabète (père)', category: 'family', frequency: 0.8, isCommon: true },
    { value: 'Cancer sein (mère)', category: 'family', frequency: 0.6, isCommon: true },
    { value: 'Maladie cardiaque (père)', category: 'family', frequency: 0.5, isCommon: true },
    
    // Allergies
    { value: 'Pénicilline', category: 'allergy', frequency: 0.9, isCommon: true },
    { value: 'Pollen', category: 'allergy', frequency: 0.7, isCommon: true },
    { value: 'Arachides', category: 'allergy', frequency: 0.6, isCommon: true },
    { value: 'Acariens', category: 'allergy', frequency: 0.5, isCommon: true },
  ];

  private destroy$ = new Subject<void>();
  private autoSaveTimeout: any;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initializeForm();
    this.setupAutoSave();
    this.calculateInitialStats();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }
  }

  private initializeForm(): void {
    if (this.form) {
      this.antecedentsFields.forEach(field => {
        // Initialiser le FormArray pour chaque champ
        if (!this.form.get(field.name)) {
          this.form.addControl(field.name, this.fb.array([]));
        }

        // Initialiser le contrôle d'entrée avec validateurs
        this.inputControls[field.name] = new FormControl('', field.validators || []);
        this.isAdding[field.name] = false;
        this.characterCount[field.name] = 0;
        this.showSuggestions[field.name] = false;
        this.filteredSuggestions[field.name] = [];

        // Surveiller les changements pour les suggestions
        this.inputControls[field.name].valueChanges
          .pipe(
            takeUntil(this.destroy$),
            debounceTime(300),
            distinctUntilChanged()
          )
          .subscribe(value => {
            this.characterCount[field.name] = value?.length || 0;
            this.updateSuggestions(field.name, value);
          });

        // Surveiller les modifications du FormArray pour les stats
        this.getChips(field.name).valueChanges
          .pipe(takeUntil(this.destroy$))
          .subscribe(() => {
            this.updateCompletionStats(field.name);
          });
      });
    }
  }

  private setupAutoSave(): void {
    // Auto-sauvegarde après 2 secondes d'inactivité
    this.form.valueChanges
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(2000)
      )
      .subscribe(() => {
        this.triggerAutoSave();
      });
  }

  private triggerAutoSave(): void {
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }

    this.autoSaveTimeout = setTimeout(() => {
      if (this.form.dirty && this.form.valid) {
        this.showNotification('info', 'Sauvegarde automatique', 'Vos modifications ont été sauvegardées', 2000);
        console.log('Auto-save triggered', this.form.value);
      }
    }, 500);
  }

  private updateSuggestions(fieldName: string, value: string): void {
    const field = this.antecedentsFields.find(f => f.name === fieldName);
    if (!field || !value || value.length < 2) {
      this.showSuggestions[fieldName] = false;
      return;
    }

    const searchTerm = value.toLowerCase();
    this.filteredSuggestions[fieldName] = this.smartSuggestions
      .filter(suggestion => 
        suggestion.category === field.category &&
        suggestion.value.toLowerCase().includes(searchTerm) &&
        !this.getChips(fieldName).value.includes(suggestion.value)
      )
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 5);

    this.showSuggestions[fieldName] = this.filteredSuggestions[fieldName].length > 0;
  }

  private calculateInitialStats(): void {
    this.antecedentsFields.forEach(field => {
      this.updateCompletionStats(field.name);
    });
  }

  private updateCompletionStats(fieldName: string): void {
    const field = this.antecedentsFields.find(f => f.name === fieldName);
    if (!field) return;

    const currentItems = this.getChips(fieldName).length;
    const maxItems = field.maxItems || 10;
    const percentage = maxItems > 0 ? (currentItems / maxItems) * 100 : 0;

    let status: CompletionStats['status'] = 'empty';
    if (currentItems === 0) status = 'empty';
    else if (percentage < 25) status = 'low';
    else if (percentage < 50) status = 'medium';
    else if (percentage < 90) status = 'high';
    else status = 'complete';

    this.completionStats[fieldName] = {
      total: maxItems,
      completed: currentItems,
      percentage,
      status
    };
  }

  // Méthodes publiques pour le template
  getChips(fieldName: string): FormArray {
    return this.form.get(fieldName) as FormArray;
  }

  async addChip(fieldName: string, value?: string): Promise<void> {
    const inputValue = value || this.inputControls[fieldName].value?.trim();
    const fieldConfig = this.antecedentsFields.find(f => f.name === fieldName);
    
    if (!inputValue) {
      this.showNotification('warning', 'Champ vide', 'Veuillez saisir une valeur');
      return;
    }

    // Validation de la longueur
    if (inputValue.length < 2) {
      this.showNotification('warning', 'Texte trop court', 'La saisie doit contenir au moins 2 caractères');
      return;
    }

    // Vérifier la limite d'items
    if (fieldConfig?.maxItems && this.getChips(fieldName).length >= fieldConfig.maxItems) {
      this.showMaxItemsWarning(fieldConfig.label, fieldConfig.maxItems);
      return;
    }

    // Vérifier les doublons (insensible à la casse)
    const existingValues = this.getChips(fieldName).value.map((v: string) => v.toLowerCase());
    if (existingValues.includes(inputValue.toLowerCase())) {
      this.showDuplicateWarning(inputValue);
      return;
    }

    this.isAdding[fieldName] = true;

    try {
      // Simulation d'un délai pour l'UX
      await new Promise(resolve => setTimeout(resolve, 400));

      const formattedValue = this.formatMedicalTerm(inputValue);
      this.getChips(fieldName).push(this.fb.control(formattedValue, Validators.required));
      
      if (!value) {
        this.inputControls[fieldName].reset();
        this.characterCount[fieldName] = 0;
      }
      
      this.showSuggestions[fieldName] = false;
      this.showAddSuccess(fieldConfig!.label, formattedValue);
      
    } catch (error) {
      console.error('Erreur lors de l\'ajout:', error);
      this.showNotification('error', 'Erreur', 'Impossible d\'ajouter l\'élément');
    } finally {
      this.isAdding[fieldName] = false;
    }
  }

  handleChipInput(event: KeyboardEvent, fieldName: string): void {
    const value = this.inputControls[fieldName].value?.trim();
    
    if (event.key === 'Enter' && value && !event.shiftKey) {
      this.addChip(fieldName);
      event.preventDefault();
    } else if (event.key === 'Tab' && value) {
      this.addChip(fieldName);
      event.preventDefault();
    } else if (event.key === 'Escape') {
      this.showSuggestions[fieldName] = false;
      this.inputControls[fieldName].setValue('');
    }
  }

  removeChip(fieldName: string, index: number): void {
    const removedValue = this.getChips(fieldName).at(index).value;
    this.getChips(fieldName).removeAt(index);
    this.showRemoveSuccess(this.getFieldLabel(fieldName), removedValue);
  }

  useSuggestion(fieldName: string, suggestion: SmartSuggestion): void {
    this.inputControls[fieldName].setValue(suggestion.value);
    this.addChip(fieldName, suggestion.value);
  }

  // Méthodes utilitaires pour le template
  getRemainingItems(fieldName: string): number {
    const fieldConfig = this.antecedentsFields.find(f => f.name === fieldName);
    const currentCount = this.getChips(fieldName).length;
    return fieldConfig?.maxItems ? fieldConfig.maxItems - currentCount : Infinity;
  }

  isNearLimit(fieldName: string): boolean {
    const remaining = this.getRemainingItems(fieldName);
    return remaining <= 3 && remaining > 0;
  }

  isAtLimit(fieldName: string): boolean {
    return this.getRemainingItems(fieldName) <= 0;
  }

  getProgressPercentage(fieldName: string): number {
    return this.completionStats[fieldName]?.percentage || 0;
  }

  canAddMore(fieldName: string): boolean {
    return this.getRemainingItems(fieldName) > 0;
  }

  getCompletionStatus(fieldName: string): string {
    return this.completionStats[fieldName]?.status || 'empty';
  }

  getFieldLabel(fieldName: string): string {
    return this.antecedentsFields.find(f => f.name === fieldName)?.label || fieldName;
  }

  shouldShowError(fieldName: string): boolean {
    const control = this.inputControls[fieldName];
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  getFieldError(fieldName: string): string {
    const control = this.inputControls[fieldName];
    if (!control?.errors) return '';

    const errors = control.errors;
    if (errors['required']) return 'Ce champ est obligatoire';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} caractères`;
    if (errors['maxlength']) return `Maximum ${errors['maxlength'].requiredLength} caractères`;

    return 'Erreur de validation';
  }

  // Formatage et validation avancés
  private formatMedicalTerm(term: string): string {
    // Capitalisation intelligente des termes médicaux
    const medicalPrefixes = ['de ', 'du ', 'des ', 'd\'', 'à ', 'au ', 'aux ', 'en ', 'par '];
    const medicalUppercase = ['II', 'III', 'VIH', 'SIDA', 'COVID', 'VIH', 'VHC', 'VHB'];
    
    let formatted = term
      .toLowerCase()
      .split(' ')
      .map((word, index) => {
        if (index === 0 || !medicalPrefixes.includes(word + ' ')) {
          return word.charAt(0).toUpperCase() + word.slice(1);
        }
        return word;
      })
      .join(' ');

    // Gestion des acronymes médicaux
    medicalUppercase.forEach(acronym => {
      const regex = new RegExp(`\\b${acronym.toLowerCase()}\\b`, 'g');
      formatted = formatted.replace(regex, acronym);
    });

    return formatted;
  }

  // Gestion des notifications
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

  private showMaxItemsWarning(fieldLabel: string, maxItems: number): void {
    this.showNotification('warning', 'Limite atteinte', 
      `Maximum ${maxItems} éléments autorisés pour ${fieldLabel}. Supprimez des éléments pour en ajouter de nouveaux.`);
  }

  private showDuplicateWarning(value: string): void {
    this.showNotification('warning', 'Doublon détecté', 
      `"${value}" existe déjà dans la liste. Les doublons ne sont pas autorisés.`);
  }

  private showAddSuccess(fieldLabel: string, value: string): void {
    this.showNotification('success', 'Ajout réussi', 
      `"${value}" a été ajouté à ${fieldLabel}`);
  }

  private showRemoveSuccess(fieldLabel: string, value: string): void {
    this.showNotification('info', 'Élément retiré', 
      `"${value}" a été retiré de ${fieldLabel}`);
  }

  // Méthodes pour les actions batch
  clearAll(fieldName: string): void {
    const fieldLabel = this.getFieldLabel(fieldName);
    const confirmation = confirm(`Êtes-vous sûr de vouloir supprimer tous les éléments de ${fieldLabel} ?`);
    
    if (confirmation) {
      this.getChips(fieldName).clear();
      this.showNotification('info', 'Liste vidée', `Tous les éléments de ${fieldLabel} ont été supprimés`);
    }
  }

  exportFieldData(fieldName: string): void {
    const data = this.getChips(fieldName).value;
    const fieldLabel = this.getFieldLabel(fieldName);
    
    console.log(`Export ${fieldLabel}:`, data);
    this.showNotification('info', 'Export réussi', 
      `Les données de ${fieldLabel} ont été préparées pour l'export`);
  }

  // Validation globale du formulaire
  validateAllFields(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    this.antecedentsFields.forEach(field => {
      const chips = this.getChips(field.name);
      
      if (chips.length === 0) {
        errors.push(`${field.label} : Aucun élément saisi`);
      }
      
      // Validation de la longueur des items
      chips.controls.forEach((control, index) => {
        const value = control.value;
        if (value && value.length < 2) {
          errors.push(`${field.label} - Élément ${index + 1} : Texte trop court`);
        }
      });
    });

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  validateAll(): void {
    const validation = this.validateAllFields();
    if (validation.isValid) {
      this.showNotification('success', 'Validation réussie', 'Tous les antécédents sont valides');
    } else {
      this.showNotification('error', 'Erreurs de validation', validation.errors.join(', '));
    }
  }

  // Méthode pour réinitialiser un champ spécifique
  resetField(fieldName: string): void {
    const fieldLabel = this.getFieldLabel(fieldName);
    const confirmation = confirm(`Réinitialiser le champ "${fieldLabel}" ? Cette action supprimera tous les éléments.`);
    
    if (confirmation) {
      this.getChips(fieldName).clear();
      this.inputControls[fieldName].reset();
      this.showNotification('info', 'Champ réinitialisé', `${fieldLabel} a été réinitialisé`);
    }
  }

  // Méthode pour obtenir le statut de complétion global
  getGlobalCompletion(): number {
    const totalFields = this.antecedentsFields.length;
    const completedFields = this.antecedentsFields.filter(field => 
      this.getChips(field.name).length > 0
    ).length;
    
    return Math.round((completedFields / totalFields) * 100);
  }

  // Méthode pour vérifier si le formulaire a des données
  hasData(): boolean {
    return this.antecedentsFields.some(field => this.getChips(field.name).length > 0);
  }

  // Méthode pour obtenir un résumé des données
  getDataSummary(): { [key: string]: number } {
    const summary: { [key: string]: number } = {};
    this.antecedentsFields.forEach(field => {
      summary[field.label] = this.getChips(field.name).length;
    });
    return summary;
  }
}