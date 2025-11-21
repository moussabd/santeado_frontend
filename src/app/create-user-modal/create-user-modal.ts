// components/create-user-modal/create-user-modal.component.ts
import { Component, EventEmitter, Output } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { AdminRequest, AdminService, PatientRequest, ProSanteRequest, UserRequest } from '../services/admin/admin';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-create-user-modal',
  templateUrl: './create-user-modal.html',
  styleUrls: ['./create-user-modal.css'],
  standalone: true,
  imports: [FormsModule, CommonModule, ReactiveFormsModule]
})
export class CreateUserModalComponent {
  @Output() userCreated = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  userForm!: FormGroup;
  roles = ['PATIENT', 'PRO_SANTE', 'ADMIN'];
  sexes = ['M', 'F'];
  situationsFamiliales = ['CÉLIBATAIRE', 'MARIÉ(E)', 'DIVORCÉ(E)', 'VEUF(VE)'];
  specialites = [
    'CARDIOLOGIE', 'DERMATOLOGIE', 'PÉDIATRIE', 'GYNÉCOLOGIE', 
    'PSYCHIATRIE', 'GÉNÉRALISTE', 'CHIRURGIE', 'OPHTALMOLOGIE',
    'RADIOLOGIE', 'ANESTHÉSIOLOGIE', 'NEUROLOGIE', 'UROLOGIE'
  ];
  niveauxAcces = ['COMPLET', 'LIMITE', 'LECTURE'];
  
  showModal = false;
  loading = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService
  ) {
    this.initForm();
  }

  private initForm(): void {
    this.userForm = this.fb.group({
      // Champs communs
      nom: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      prenom: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      sexe: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      telephone: ['', [Validators.required, Validators.pattern(/^[0-9+\-\s()]{10,}$/)]],
      adresse: ['', [Validators.required, Validators.minLength(5)]],
      role: ['PATIENT', Validators.required],
      
      // Champs spécifiques Patient
      lieuNaissance: [''],
      dateNaissance: [''],
      situationFamiliale: [''],
      
      // Champs spécifiques ProSante
      specialite: [''],
      description: [''],
      tarif: [0, [Validators.min(0)]],
      
      // Champs spécifiques Admin
      niveauAcces: ['COMPLET'],
      estSuperAdmin: [false],
      departement: [''],
      
      // Coordonnées géo
      latitude: [null],
      longitude: [null]
    });

    // Écouter les changements de rôle pour ajuster la validation
    this.userForm.get('role')?.valueChanges.subscribe(role => {
      this.updateFormValidation(role);
    });
  }

  private updateFormValidation(role: string): void {
    const patientFields = ['lieuNaissance', 'dateNaissance', 'situationFamiliale'];
    const proFields = ['specialite', 'description', 'tarif'];
    const adminFields = ['niveauAcces', 'departement'];

    // Réinitialiser tous les validateurs
    patientFields.forEach(field => {
      const control = this.userForm.get(field);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });
    
    proFields.forEach(field => {
      const control = this.userForm.get(field);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });
    
    adminFields.forEach(field => {
      const control = this.userForm.get(field);
      control?.clearValidators();
      control?.updateValueAndValidity();
    });

    // Ajouter les validateurs selon le rôle
    switch (role) {
      case 'PATIENT':
        this.userForm.get('lieuNaissance')?.setValidators([Validators.required]);
        this.userForm.get('dateNaissance')?.setValidators([Validators.required]);
        break;
      case 'PRO_SANTE':
        this.userForm.get('specialite')?.setValidators([Validators.required]);
        this.userForm.get('tarif')?.setValidators([Validators.required, Validators.min(0)]);
        break;
      case 'ADMIN':
        this.userForm.get('niveauAcces')?.setValidators([Validators.required]);
        break;
    }

    // Mettre à jour la validation
    patientFields.forEach(field => this.userForm.get(field)?.updateValueAndValidity());
    proFields.forEach(field => this.userForm.get(field)?.updateValueAndValidity());
    adminFields.forEach(field => this.userForm.get(field)?.updateValueAndValidity());
  }

  open(): void {
    this.showModal = true;
    this.errorMessage = '';
    this.userForm.reset({
      role: 'PATIENT',
      tarif: 0,
      niveauAcces: 'COMPLET',
      estSuperAdmin: false,
      sexe: ''
    });
    this.updateFormValidation('PATIENT');
    
    // Empêcher le défilement du body
    document.body.style.overflow = 'hidden';
  }

  close(): void {
    this.showModal = false;
    this.closed.emit();
    
    // Rétablir le défilement du body
    document.body.style.overflow = 'auto';
  }

  onSubmit(): void {
    if (this.userForm.valid) {
      this.loading = true;
      this.errorMessage = '';

      const formData: UserRequest = this.prepareFormData();

      this.adminService.createUser(formData).subscribe({
        next: (response) => {
          this.loading = false;
          this.showModal = false;
          document.body.style.overflow = 'auto';
          this.userCreated.emit();
          this.showSuccess('Utilisateur créé avec succès !');
        },
        error: (error) => {
          this.loading = false;
          this.errorMessage = this.getErrorMessage(error);
          console.error('Erreur création utilisateur:', error);
        }
      });
    } else {
      this.markFormGroupTouched();
    }
  }

  private prepareFormData(): UserRequest {
    const formValue = this.userForm.value;
    
    // Nettoyer les données selon le rôle
    const baseData: UserRequest = {
      nom: formValue.nom,
      prenom: formValue.prenom,
      sexe: formValue.sexe,
      email: formValue.email,
      telephone: formValue.telephone,
      adresse: formValue.adresse,
      enabled: true,
      role: formValue.role,
      latitude: formValue.latitude,
      longitude: formValue.longitude
    };

    // Ajouter les champs spécifiques selon le rôle
    switch (formValue.role) {
      case 'PATIENT':
        const patientData: PatientRequest = {
          ...baseData,
          role: 'PATIENT',
          lieuNaissance: formValue.lieuNaissance,
          dateNaissance: formValue.dateNaissance,
          situationFamiliale: formValue.situationFamiliale
        };
        return patientData;
        break;
      case 'PRO_SANTE':
        const proSanteData: ProSanteRequest = {
           ...baseData,
           role: 'PRO_SANTE',
           specialite: formValue.specialite,
           description: formValue.description,
           tarif: formValue.tarif
      };
      return proSanteData;
      break;
      case 'ADMIN':
        const adminData: AdminRequest = {
          ...baseData,
          role: 'ADMIN',
          niveauAcces: formValue.niveauAcces,
          estSuperAdmin: formValue.estSuperAdmin,
          departement: formValue.departement
        };
        return adminData;

      default:
        throw new Error(`Rôle non supporté: ${formValue.role}`);
    }

  }

  private getErrorMessage(error: any): string {
    if (error.status === 409) {
      return 'Un utilisateur avec cet email existe déjà.';
    } else if (error.error?.message) {
      return error.error.message;
    } else if (error.status === 400) {
      return 'Données invalides. Veuillez vérifier les informations saisies.';
    } else {
      return 'Erreur lors de la création de l\'utilisateur. Veuillez réessayer.';
    }
  }

  private markFormGroupTouched(): void {
    Object.keys(this.userForm.controls).forEach(key => {
      const control = this.userForm.get(key);
      control?.markAsTouched();
    });
  }

  private showSuccess(message: string): void {
    // Implémentez votre système de notification
    console.log('SUCCESS:', message);
  }

  // Getters pour faciliter l'accès aux contrôles dans le template
  get nom() { return this.userForm.get('nom'); }
  get prenom() { return this.userForm.get('prenom'); }
  get email() { return this.userForm.get('email'); }
  get telephone() { return this.userForm.get('telephone'); }
  get adresse() { return this.userForm.get('adresse'); }
  get role() { return this.userForm.get('role'); }
  get sexe() { return this.userForm.get('sexe'); }
  get lieuNaissance() { return this.userForm.get('lieuNaissance'); }
  get dateNaissance() { return this.userForm.get('dateNaissance'); }
  get specialite() { return this.userForm.get('specialite'); }
  get tarif() { return this.userForm.get('tarif'); }
  get niveauAcces() { return this.userForm.get('niveauAcces'); }

  // Vérifier si le rôle actuel est Patient
  get isPatient(): boolean {
    return this.role?.value === 'PATIENT';
  }

  // Vérifier si le rôle actuel est ProSante
  get isProSante(): boolean {
    return this.role?.value === 'PRO_SANTE';
  }

  // Vérifier si le rôle actuel est Admin
  get isAdmin(): boolean {
    return this.role?.value === 'ADMIN';
  }

  // Méthode pour fermer la modal en cliquant sur le backdrop
  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close();
    }
  }
}