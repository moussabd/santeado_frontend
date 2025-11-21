import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, OnDestroy, Output, EventEmitter } from '@angular/core';
import { FormGroup, FormControl, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

export interface CountryCallingCode {
  code: string;
  name: string;
  flag?: string;
  countryCode: string;
}

export interface PhoneValidationResult {
  isValid: boolean;
  country?: string;
  format?: string;
  suggestion?: string;
}

@Component({
  selector: 'app-infos-urgence',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './infos.urgence.component.html',
  styleUrl: './infos.urgence.component.css'
})
export class InfosUrgenceComponent implements OnInit, OnDestroy {
  @Input() form!: FormGroup;
  @Input() countryCallingCodes: CountryCallingCode[] = [];
  @Output() validityChanged = new EventEmitter<boolean>();
  @Output() dataSaved = new EventEmitter<void>();

  // États du composant
  isCheckingPhone = false;
  phoneValidationResult: PhoneValidationResult | null = null;
  completionPercentage = 0;
  lastSaveTime: Date | null = null;
  fieldFocusStates: { [key: string]: boolean } = {};

  // Configuration des champs
  readonly fieldConfigs = {
    personneUrgence: {
      label: 'Contact d\'urgence',
      placeholder: 'Nom et prénom du contact',
      icon: 'bi-person-badge',
      description: 'Personne à contacter en cas d\'urgence médicale',
      maxLength: 50,
      examples: ['Jean Dupont', 'Marie Martin']
    },
    couvertureSociale: {
      label: 'Couverture Sociale',
      placeholder: 'Ex: CNSS, RAMED, CNOPS, Assurance privée...',
      icon: 'bi-shield-check',
      description: 'Organisme de prise en charge médicale',
      maxLength: 40,
      examples: ['CNSS', 'RAMED', 'CNOPS', 'AXA Assurance']
    },
    telephone: {
      label: 'Téléphone d\'urgence',
      placeholder: 'Numéro de téléphone',
      icon: 'bi-telephone',
      description: 'Numéro accessible 24h/24 pour les urgences',
      maxLength: 15
    }
  };

  private destroy$ = new Subject<void>();
  private autoSaveTimeout: any;

  ngOnInit(): void {
    this.initializeForm();
    this.setupFormListeners();
    this.calculateCompletion();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }
  }

  private initializeForm(): void {
    if (!this.form) return;

    // S'assurer que tous les contrôles existent
    const requiredControls = ['personneUrgence', 'couvertureSociale', 'indicatifUrgence', 'telPersonneUrgence'];
    requiredControls.forEach(controlName => {
      if (!this.form.get(controlName)) {
        this.form.addControl(controlName, new FormControl('', Validators.required));
      }
    });

    // Configurer les validateurs avancés
    this.setupAdvancedValidators();
  }

  private setupAdvancedValidators(): void {
    // Validateur pour le nom du contact (lettres, espaces, apostrophes)
    this.personneUrgenceControl?.setValidators([
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(50),
      this.nameValidator.bind(this)
    ]);

    // Validateur pour la couverture sociale
    this.couvertureSocialeControl?.setValidators([
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(40)
    ]);

    // Validateur personnalisé pour le téléphone
    this.telPersonneUrgenceControl?.setValidators([
      Validators.required,
      this.phoneValidator.bind(this)
    ]);
  }

  private setupFormListeners(): void {
    // Écouter les changements pour le calcul de progression
    this.form.valueChanges
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(300)
      )
      .subscribe(() => {
        this.calculateCompletion();
        this.triggerAutoSave();
      });

    // Écouter les changements de validité
    this.form.statusChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.validityChanged.emit(this.form.valid);
      });

    // Écouter les changements d'indicatif pour revalider le téléphone
    this.indicatifUrgenceControl?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.telPersonneUrgenceControl?.updateValueAndValidity();
        this.validatePhoneNumber();
      });

    // Écouter les changements de numéro pour validation en temps réel
    this.telPersonneUrgenceControl?.valueChanges
      .pipe(
        takeUntil(this.destroy$),
        debounceTime(500),
        distinctUntilChanged()
      )
      .subscribe(() => {
        this.validatePhoneNumber();
      });
  }

  // Validateurs personnalisés
  private nameValidator(control: AbstractControl): { [key: string]: any } | null {
    if (!control.value) return null;

    const nameRegex = /^[a-zA-ZÀ-ÿ\s\'\-]{2,50}$/;
    if (!nameRegex.test(control.value)) {
      return { invalidName: 'Le nom contient des caractères non autorisés' };
    }

    return null;
  }

  private phoneValidator(control: AbstractControl): { [key: string]: any } | null {
    if (!control.value) return null;

    const phoneValue = control.value.replace(/\s/g, '');
    const phoneRegex = /^[\+]?[0-9\s\-\(\)]{8,15}$/;

    if (!phoneRegex.test(phoneValue)) {
      return { invalidFormat: 'Format de téléphone invalide' };
    }

    return null;
  }

  // Validation avancée du numéro de téléphone
  private async validatePhoneNumber(): Promise<void> {
    const phoneValue = this.telPersonneUrgenceControl?.value;
    const indicatif = this.indicatifUrgenceControl?.value;

    if (!phoneValue || !indicatif) {
      this.phoneValidationResult = null;
      return;
    }

    this.isCheckingPhone = true;

    try {
      // Simulation d'une validation serveur
      await new Promise(resolve => setTimeout(resolve, 800));

      const fullNumber = indicatif + phoneValue.replace(/\s/g, '');
      const isValid = this.validateInternationalPhone(fullNumber);

      this.phoneValidationResult = {
        isValid,
        country: this.getCountryFromIndicatif(indicatif),
        format: this.formatPhoneNumber(phoneValue),
        suggestion: isValid ? undefined : this.suggestPhoneFormat(phoneValue)
      };

      if (!isValid) {
        this.telPersonneUrgenceControl?.setErrors({ invalidPhone: true });
      }

    } catch (error) {
      console.error('Erreur validation téléphone:', error);
    } finally {
      this.isCheckingPhone = false;
    }
  }

  private validateInternationalPhone(phone: string): boolean {
    // Validation basique pour la démo - en production, utiliser une lib comme libphonenumber
    const internationalRegex = /^[\+][1-9]{1}[0-9]{0,2}[\s]?[0-9]{1,}[\s]?[0-9]{1,}[\s]?[0-9]{1,}$/;
    return internationalRegex.test(phone);
  }

  private getCountryFromIndicatif(indicatif: string): string {
    const country = this.countryCallingCodes.find(c => c.code === indicatif);
    return country?.name || 'Pays inconnu';
  }

  private formatPhoneNumber(phone: string): string {
    // Formatage basique - adapter selon le pays
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length <= 2) return cleaned;
    if (cleaned.length <= 4) return `${cleaned.slice(0, 2)} ${cleaned.slice(2)}`;
    if (cleaned.length <= 6) return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4)}`;
    return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6)}`;
  }

  private suggestPhoneFormat(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6, 8)} ${cleaned.slice(8)}`;
    }
    return 'Format attendu: 12 34 56 78 90';
  }

  // Calcul de la progression
  private calculateCompletion(): void {
    const totalFields = 4; // personneUrgence, couvertureSociale, indicatifUrgence, telPersonneUrgence
    let completedFields = 0;

    if (this.personneUrgenceControl?.valid) completedFields++;
    if (this.couvertureSocialeControl?.valid) completedFields++;
    if (this.indicatifUrgenceControl?.valid) completedFields++;
    if (this.telPersonneUrgenceControl?.valid) completedFields++;

    this.completionPercentage = Math.round((completedFields / totalFields) * 100);
  }

  // Auto-sauvegarde
  private triggerAutoSave(): void {
    if (this.autoSaveTimeout) {
      clearTimeout(this.autoSaveTimeout);
    }

    this.autoSaveTimeout = setTimeout(() => {
      if (this.form.dirty && this.form.valid) {
        this.lastSaveTime = new Date();
        this.dataSaved.emit();
        this.showNotification('success', 'Sauvegardé', 'Les informations d\'urgence ont été sauvegardées', 2000);
      }
    }, 1000);
  }

  // Gestion du focus
  onFieldFocus(fieldName: string): void {
    this.fieldFocusStates[fieldName] = true;
  }

  onFieldBlur(fieldName: string): void {
    this.fieldFocusStates[fieldName] = false;
  }

  // Assistance utilisateur
  suggestEmergencyContact(): void {
    const suggestions = ['Père', 'Mère', 'Conjoint(e)', 'Frère', 'Sœur', 'Enfant', 'Ami proche'];
    const randomSuggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
    
    if (!this.personneUrgenceControl?.value) {
      this.personneUrgenceControl?.setValue(randomSuggestion);
      this.showNotification('info', 'Suggestion', `Contact suggéré: ${randomSuggestion}`);
    }
  }

  fillWithExample(fieldName: string): void {
    const examples: { [key: string]: string } = {
      couvertureSociale: 'CNSS',
      personneUrgence: 'Jean Dupont'
    };

    if (examples[fieldName] && !this.form.get(fieldName)?.value) {
      this.form.get(fieldName)?.setValue(examples[fieldName]);
    }
  }

  // Getters pour les contrôles
  get personneUrgenceControl(): AbstractControl | null {
    return this.form.get('personneUrgence');
  }

  get couvertureSocialeControl(): AbstractControl | null {
    return this.form.get('couvertureSociale');
  }

  get indicatifUrgenceControl(): AbstractControl | null {
    return this.form.get('indicatifUrgence');
  }

  get telPersonneUrgenceControl(): AbstractControl | null {
    return this.form.get('telPersonneUrgence');
  }

  // Méthodes utilitaires pour le template
  getFieldStatus(fieldName: string): 'valid' | 'invalid' | 'pending' | 'pristine' {
    const control = this.form.get(fieldName);
    if (!control) return 'pristine';

    if (control.pending) return 'pending';
    if (control.invalid && (control.dirty || control.touched)) return 'invalid';
    if (control.valid) return 'valid';
    return 'pristine';
  }

  getFieldError(fieldName: string): string {
    const control = this.form.get(fieldName);
    if (!control?.errors) return '';

    const errors = control.errors;
    if (errors['required']) return 'Ce champ est obligatoire';
    if (errors['invalidName']) return errors['invalidName'];
    if (errors['invalidFormat']) return errors['invalidFormat'];
    if (errors['invalidPhone']) return 'Numéro de téléphone invalide';
    if (errors['minlength']) return `Minimum ${errors['minlength'].requiredLength} caractères`;
    if (errors['maxlength']) return `Maximum ${errors['maxlength'].requiredLength} caractères`;

    return 'Erreur de validation';
  }

  shouldShowError(fieldName: string): boolean {
    const control = this.form.get(fieldName);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  // Méthode pour obtenir la classe CSS en fonction du statut du champ
  getFieldClass(fieldName: string): string {
    const status = this.getFieldStatus(fieldName);
    const baseClass = 'w-full pl-10 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition';
    
    switch (status) {
      case 'invalid':
        return `${baseClass} border-red-500`;
      case 'valid':
        return `${baseClass} border-green-500`;
      case 'pending':
        return `${baseClass} border-yellow-500`;
      default:
        return `${baseClass} border-gray-300`;
    }
  }

  // Notifications (version simplifiée sans Material)
  private showNotification(type: 'success' | 'info' | 'warning' | 'error', title: string, message: string, duration = 4000): void {
    // Créer une notification native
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

  // Formatage pour l'affichage
  getFormattedLastSaveTime(): string {
    if (!this.lastSaveTime) return '';
    
    const now = new Date();
    const diff = now.getTime() - this.lastSaveTime.getTime();
    const minutes = Math.floor(diff / 60000);
    
    if (minutes < 1) return 'À l\'instant';
    if (minutes === 1) return 'Il y a 1 minute';
    if (minutes < 60) return `Il y a ${minutes} minutes`;
    
    const hours = Math.floor(minutes / 60);
    if (hours === 1) return 'Il y a 1 heure';
    return `Il y a ${hours} heures`;
  }

  // Méthode pour soumettre le formulaire
  onSubmit(): void {
    if (this.form.valid) {
      this.dataSaved.emit();
      this.showNotification('success', 'Succès', 'Informations d\'urgence sauvegardées avec succès');
    } else {
      this.showNotification('error', 'Erreur', 'Veuillez corriger les erreurs dans le formulaire');
      // Marquer tous les champs comme touchés pour afficher les erreurs
      Object.keys(this.form.controls).forEach(key => {
        this.form.get(key)?.markAsTouched();
      });
    }
  }
}