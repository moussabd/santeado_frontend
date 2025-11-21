import { Component, OnInit, ViewChild, ElementRef, HostListener } from '@angular/core';
import { FormBuilder, FormGroup, FormControl, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { DossierMedical } from '../interfaces/dossier.medical';
import { DossierMedicalService } from '../services/dossier-medical/dossier-medical.service';
import { ActivatedRoute, Router } from '@angular/router';
import { AntecedentsFormComponent } from './antecedents-form/antecedents-form.component';
import { ExamenCliniqueFormComponent } from './examen-clinique-form/examen-clinique-form.component';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatStepperModule } from '@angular/material/stepper';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { trigger, transition, style, animate } from '@angular/animations';
import { ExamensComplementairesComponent } from './examens.complementaires/examens.complementaires.component';
import { TraitementsComponent } from './traitements/traitements.component';
import { PhoneRegexService, CountryCallingCode } from '../services/phone.regex/phone.regex.service';
import { MatSelectModule } from '@angular/material/select';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { InfosUrgenceComponent } from './infos.urgence/infos.urgence.component';
import { DiagnosticMedicalComponent } from './diagnostic-medical/diagnostic-medical.component';
import { EvolutionSuiviComponent } from './evolution-suivi/evolution-suivi.component';
import { CorrespondancesComponent } from "./correspondances/correspondances.component";
import { TraitementPrescription } from '../interfaces/traitement-prescription';
import { EvolutionSuivi } from '../interfaces/evolution-suivi';
import { DiagnosticMedical } from '../interfaces/diagnostic.medical';
import { catchError, map, of, switchMap } from 'rxjs';
import { AuthService } from '../services/auth/auth.service';
import { PatientService } from '../services/patient/patient.service';
import { Patient } from '../interfaces/patient';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatBadgeModule } from '@angular/material/badge';
import { NotificationService } from '../services/notification/notification.service';

// Interface pour les notifications de progression
interface ProgressNotification {
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  duration?: number;
  action?: string;
}

@Component({
  selector: 'app-dossier.medical',
  imports: [
    AntecedentsFormComponent,
    ExamenCliniqueFormComponent,
    ExamensComplementairesComponent,
    DiagnosticMedicalComponent,
    TraitementsComponent,
    InfosUrgenceComponent,
    EvolutionSuiviComponent,
    CorrespondancesComponent,
    MatFormFieldModule,
    MatStepperModule,
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    MatInputModule,
    MatIconModule,
    MatSelectModule,
    MatAutocompleteModule,
    MatSnackBarModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatBadgeModule
  ],
  templateUrl: './dossier.medical.component.html',
  styleUrl: './dossier.medical.component.css',
  animations: [
    trigger('stepContentAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateX(20px)' }),
        animate('600ms cubic-bezier(0.4, 0.0, 0.2, 1)', style({ opacity: 1, transform: 'translateX(0)' })),
      ]),
      transition(':leave', [
        animate('400ms cubic-bezier(0.4, 0.0, 0.2, 1)', style({ opacity: 0, transform: 'translateX(-20px)' })),
      ]),
    ]),
    trigger('notificationAnimation', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(-20px) scale(0.9)' }),
        animate('300ms cubic-bezier(0.4, 0.0, 0.2, 1)', style({ opacity: 1, transform: 'translateY(0) scale(1)' })),
      ]),
      transition(':leave', [
        animate('200ms cubic-bezier(0.4, 0.0, 0.2, 1)', style({ opacity: 0, transform: 'scale(0.9)' })),
      ]),
    ]),
  ],
})
export class DossierMedicalComponent implements OnInit {
  @ViewChild('stepperContainer') stepperContainer!: ElementRef;

  dossierForm: FormGroup;
  dossierMedical!: DossierMedical;
  patientId!: number;
  currentPatient!: Patient | null;
  countryCallingCodes: CountryCallingCode[] = [];
  selectedCallingCode?: CountryCallingCode;
  filteredCodes: CountryCallingCode[] = [];

  steps: any[] = [];
  visibleSteps: any[] = [];
  activeStepIndex = 0;
  currentIndex = 0;
  groupSize = 3;

  // États UI/UX avancés
  isSaving = false;
  saveProgress = 0;
  autoSaveInterval: any;
  lastSaveTime: Date | null = null;
  hasUnsavedChanges = false;

  // Notifications de progression
  progressNotifications: ProgressNotification[] = [];
  showProgressPanel = false;

  // Statistiques de complétion
  completionStats = {
    totalFields: 0,
    completedFields: 0,
    completionPercentage: 0,
    stepCompletion: [] as { step: string, completed: number, total: number, percentage: number }[]
  };

  // Timer de session
  sessionStartTime = new Date();
  sessionDuration = '00:00';

  constructor(
    private fb: FormBuilder,
    private dossierService: DossierMedicalService,
    private phoneRegexService: PhoneRegexService,
    private router: Router,
    private route: ActivatedRoute,
    private authService: AuthService,
    private patientService: PatientService,
    private snackBar: MatSnackBar,
    private notificationService: NotificationService
  ) {
    this.dossierForm = this.fb.group({
      infos: this.fb.group({
        couvertureSociale: [''],
        personneUrgence: [''],
        indicatifUrgence: ['', Validators.required],
        telPersonneUrgence: ['', Validators.required],
      }),
      antecedents: this.fb.group({
        antecedentsMedicaux: this.fb.array([]),
        antecedentsChirurgicaux: this.fb.array([]),
        antecedentsObstetricaux: this.fb.array([]),
        antecedentsPsychologiques: this.fb.array([]),
        maladiesFamiliales: this.fb.array([]),
        allergies: this.fb.array([]),
      }),
      examenClinique: this.fb.group({
        poids: [0],
        taille: [0],
        tensionArterielle: [''],
        temperature: [0],
        frequenceCardiaque: [0],
        saturationOxygene: [0],
        bilanPhysique: this.fb.array([]),
        observations: this.fb.array([]),
      }),
      examensComplementaires: this.fb.group({
        analysesSanguines: this.fb.array([]),
        analysesUrines: this.fb.array([]),
        radiographies: this.fb.array([]),
        echographies: this.fb.array([]),
        irm: this.fb.array([]),
        testsSpeciaux: this.fb.array([]),
        scanners: this.fb.array([]),
      }),
      traitements: this.fb.group({
        medicaments: this.fb.array([]),
        soinsParamedicaux: this.fb.array([]),
        interventions: this.fb.array([]),
      }),
      diagnosticMedical: this.fb.group({
        diagnosticPrincipal: [''],
        codePrincipal: [''],
        systemeCodification: [''],
        diagnosticsSecondaires: this.fb.array([])
      }),
      evolutionSuivi: this.fb.group({
        notesEvolution: this.fb.array([]),
        consultations: this.fb.array([]),
        courbes: this.fb.array([]),
      }),
      correspondances: this.fb.group({
        compteRenduHospitalisation: this.fb.group({
          dateAdmission: [''],
          dateSortie: [''],
          diagnosticAdmission: [''],
          diagnosticSortie: [''],
          examensEffectues: [''],
          traitements: this.fb.array([]),
          evolution: this.fb.array([]),
          recommandationsSortie: ['']
        }),
        compteRenduOperatoire: this.fb.group({
          nomIntervention: [''],
          indicationOperatoire: [''],
          descriptionActe: [''],
          conclusion: [''],
          complications: this.fb.array([]),
        }),
        lettreConfrere: this.fb.group({
          motifConsultation: [''],
          diagnostic: [''],
          traitementsProposes: this.fb.array([]),
          recommandationsSuivi: this.fb.array([]),
          resultatsExamens: this.fb.array([])
        })
      })
    });

    this.steps = [
      { key: 'infos', title: 'Infos personnelles', subtitle: 'Couverture & urgence', form: this.infosForm, icon: 'bi-person-circle', color: 'blue' },
      { key: 'antecedents', title: 'Antécédents', subtitle: 'Historique médical', form: this.antecedentsForm, icon: 'bi-journal-medical', color: 'green' },
      { key: 'examenClinique', title: 'Examen Clinique', subtitle: 'Analyse du jour', form: this.examenCliniqueForm, icon: 'bi-clipboard-heart', color: 'red' },
      { key: 'examensComplementaires', title: 'Examens Complémentaires', subtitle: 'Résultats médicaux', form: this.examensComplementairesForm, icon: 'bi-file-medical', color: 'purple' },
      { key: 'traitements', title: 'Traitements', subtitle: 'Plan thérapeutique', form: this.traitementsForm, icon: 'bi-capsule', color: 'orange' },
      { key: 'diagnosticMedical', title: 'Diagnostic Médical', subtitle: 'Évaluation clinique', form: this.diagnosticMedicalForm, icon: 'bi-stethoscope', color: 'indigo' },
      { key: 'evolutionSuivi', title: 'Évolution & Suivi', subtitle: 'Notes et courbes', form: this.evolutionSuiviForm, icon: 'bi-graph-up', color: 'teal' },
      { key: 'correspondances', title: 'Correspondances', subtitle: 'Médecin référent', form: this.correspondancesForm, icon: 'bi-envelope', color: 'pink' },
    ];
  }

  ngOnInit(): void {
    this.patientId = +this.route.snapshot.paramMap.get('id')!;
    this.updateVisibleSteps();
    this.startSessionTimer();
    this.setupAutoSave();
    this.calculateCompletionStats();

    this.phoneRegexService.getCountryCallingCodes().subscribe({
      next: (codes) => {
        this.countryCallingCodes = codes;
        const indicatif = this.infosForm.get('indicatifUrgence')?.value;
        if (indicatif) {
          this.selectedCallingCode = this.countryCallingCodes.find(c => c.code === indicatif);
        }
      },
      error: (err) => console.error('Erreur chargement indicatifs téléphoniques', err),
    });

    const currentUser = this.authService.getUser();
    console.log('👤 Utilisateur connecté:', currentUser);

    if (currentUser && currentUser.id) {
      this.patientService.getPatientById(this.patientId).pipe(
        switchMap(patient => {
          this.currentPatient = patient;
          console.log('🧍 Patient chargé:', patient);

          return this.dossierService.getDossierByPatientId(this.patientId).pipe(
            map(dossiers => dossiers.length > 0 ? dossiers[dossiers.length - 1] : null),
            switchMap(dossier => {
              if (dossier) {
                this.dossierMedical = dossier;
                this.patchForm(dossier);
                this.setupPhoneValidation();
                this.showNotification('success', 'Dossier médical chargé', 'Le dossier du patient a été chargé avec succès');
                return of(dossier);
              } else {
                return this.dossierService.creerDossier(this.patientId).pipe(
                  map(newDossier => {
                    this.dossierMedical = newDossier;
                    this.showNotification('success', 'Nouveau dossier créé', 'Un nouveau dossier médical a été créé pour ce patient');
                    return newDossier;
                  })
                );
              }
            })
          );
        }),
        catchError(err => {
          console.error("❌ Erreur lors de la récupération du patient/dossier:", err);
          this.showNotification('error', 'Erreur de chargement', 'Impossible de charger le dossier médical');
          return of(null);
        })
      ).subscribe();
    } else {
      console.error("⚠️ Impossible de récupérer l'utilisateur connecté.");
      this.showNotification('warning', 'Session expirée', 'Veuillez vous reconnecter');
    }

    this.infosForm.get('indicatifUrgence')?.valueChanges.subscribe(() => this.setupPhoneValidation());
    this.infosForm.get('telPersonneUrgence')?.valueChanges.subscribe(() => this.setupPhoneValidation());

    // Surveiller les changements pour calculer la progression
    this.dossierForm.valueChanges.subscribe(() => {
      this.hasUnsavedChanges = true;
      this.calculateCompletionStats();
    });
  }

  /**
   * NOTIFICATIONS ET FEEDBACK AVANCÉS
   */
  showNotification(type: 'success' | 'info' | 'warning' | 'error', title: string, message: string, duration = 5000): void {
    const notification: ProgressNotification = {
      type,
      title,
      message,
      duration
    };

    this.progressNotifications.unshift(notification);
    
    // Snackbar Material pour les notifications importantes
    if (type === 'error' || type === 'success') {
      this.snackBar.open(`${title}: ${message}`, 'Fermer', {
        duration: duration,
        panelClass: [`snackbar-${type}`],
        horizontalPosition: 'right',
        verticalPosition: 'top'
      });
    }

    // Notification système pour les dossiers médicaux
    if (type === 'success' && title.includes('sauvegardé')) {
      this.notificationService.createNotification({
        type: 'DOSSIER_MEDICAL',
        titre: 'Dossier médical mis à jour',
        message: `Le dossier de ${this.currentPatient?.nom} a été sauvegardé`,
        utilisateurId: this.authService.getUser().id,
        lien: `/dossier-medical/${this.patientId}`
      }).subscribe();
    }

    // Auto-remove notification after duration
    setTimeout(() => {
      const index = this.progressNotifications.indexOf(notification);
      if (index > -1) {
        this.progressNotifications.splice(index, 1);
      }
    }, duration);
  }

  removeNotification(notification: ProgressNotification): void {
    const index = this.progressNotifications.indexOf(notification);
    if (index > -1) {
      this.progressNotifications.splice(index, 1);
    }
  }

  /**
   * CALCUL DE PROGRESSION INTELLIGENT
   */
  calculateCompletionStats(): void {
    let totalFields = 0;
    let completedFields = 0;
    const stepCompletion = [];

    for (const step of this.steps) {
      const stepForm = step.form;
      const stepFields = this.countFormFields(stepForm);
      const completedStepFields = this.countCompletedFields(stepForm);
      
      totalFields += stepFields.total;
      completedFields += completedStepFields.completed;
      
      stepCompletion.push({
        step: step.title,
        completed: completedStepFields.completed,
        total: stepFields.total,
        percentage: stepFields.total > 0 ? Math.round((completedStepFields.completed / stepFields.total) * 100) : 0
      });
    }

    this.completionStats = {
      totalFields,
      completedFields,
      completionPercentage: totalFields > 0 ? Math.round((completedFields / totalFields) * 100) : 0,
      stepCompletion
    };
  }

  private countFormFields(form: FormGroup): { total: number, required: number } {
    let total = 0;
    let required = 0;

    const countFields = (control: any, path: string = '') => {
      if (control instanceof FormGroup) {
        Object.keys(control.controls).forEach(key => {
          countFields(control.controls[key], path ? `${path}.${key}` : key);
        });
      } else if (control instanceof FormControl) {
        total++;
        if (control.validator && control.validator({} as any)?.['required']) {
          required++;
        }
      }
    };

    countFields(form);
    return { total, required };
  }

  private countCompletedFields(form: FormGroup): { completed: number, valid: number } {
    let completed = 0;
    let valid = 0;

    const countCompleted = (control: any) => {
      if (control instanceof FormGroup) {
        Object.keys(control.controls).forEach(key => {
          countCompleted(control.controls[key]);
        });
      } else if (control instanceof FormControl) {
        if (control.value !== null && control.value !== '' && control.value !== 0) {
          completed++;
        }
        if (control.valid) {
          valid++;
        }
      }
    };

    countCompleted(form);
    return { completed, valid };
  }

  /**
   * SAUVEGARDE AUTOMATIQUE ET MANUELLE AVEC FEEDBACK
   */
  setupAutoSave(): void {
    // Sauvegarde automatique toutes les 2 minutes
    this.autoSaveInterval = setInterval(() => {
      if (this.hasUnsavedChanges && this.dossierForm.valid) {
        this.savePartial(true);
      }
    }, 120000); // 2 minutes
  }

  async savePartial(isAutoSave = false): Promise<void> {
    if (this.isSaving) return;

    this.isSaving = true;
    this.saveProgress = 0;
    const id = this.dossierMedical.id;

    if (!id) {
      this.showNotification('error', 'Erreur', 'Aucun dossier médical à sauvegarder');
      this.isSaving = false;
      return;
    }

    try {
      const data = this.dossierForm.value;

      // Fusion indicatif + numéro
      if (data.infos.indicatifUrgence && data.infos.telPersonneUrgence) {
        data.infos.telPersonneUrgence = data.infos.indicatifUrgence + data.infos.telPersonneUrgence;
      }
      delete data.infos.indicatifUrgence;

      // Simulation de progression pour l'UX
      const updatePromises = [];

      // Infos urgence
      this.saveProgress = 10;
      updatePromises.push(
        this.dossierService.updateInfosUrgence(id, data.infos).toPromise()
      );

      // Antécédents
      this.saveProgress = 25;
      updatePromises.push(
        this.dossierService.updateAntecedents(id, data.antecedents).toPromise()
      );

      // Examen clinique
      this.saveProgress = 40;
      updatePromises.push(
        this.dossierService.updateExamenClinique(id, data.examenClinique).toPromise()
      );

      // Examens complémentaires
      this.saveProgress = 55;
      updatePromises.push(
        this.dossierService.updateExamensComplementaires(id, data.examensComplementaires).toPromise()
      );

      // Traitements
      this.saveProgress = 70;
      updatePromises.push(
        this.dossierService.updateTraitements(id, data.traitements).toPromise()
      );

      // Diagnostic médical
      this.saveProgress = 80;
      updatePromises.push(
        this.dossierService.updateDiagnosticMedical(id, data.diagnosticMedical).toPromise()
      );

      // Évolution suivi
      this.saveProgress = 90;
      updatePromises.push(
        this.dossierService.updateEvolutionSuivi(id, data.evolutionSuivi).toPromise()
      );

      // Correspondances
      this.saveProgress = 95;
      updatePromises.push(
        this.dossierService.updateCorrespondances(id, data.correspondances).toPromise()
      );

      await Promise.all(updatePromises);
      
      this.saveProgress = 100;
      this.lastSaveTime = new Date();
      this.hasUnsavedChanges = false;

      if (isAutoSave) {
        this.showNotification('info', 'Sauvegarde automatique', 'Vos modifications ont été sauvegardées automatiquement', 3000);
      } else {
        this.showNotification('success', 'Sauvegarde réussie', 'Toutes les données ont été sauvegardées avec succès');
      }

      // Mettre à jour les stats après sauvegarde
      this.calculateCompletionStats();

    } catch (error) {
      console.error('Erreur lors de la sauvegarde:', error);
      this.showNotification('error', 'Erreur de sauvegarde', 'Impossible de sauvegarder les modifications');
    } finally {
      setTimeout(() => {
        this.isSaving = false;
        this.saveProgress = 0;
      }, 1000);
    }
  }

  /**
   * GESTION DE LA SESSION
   */
  startSessionTimer(): void {
    setInterval(() => {
      const now = new Date();
      const diff = now.getTime() - this.sessionStartTime.getTime();
      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      this.sessionDuration = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }, 1000);
  }

  /**
   * GESTION DES ÉTAPES AMÉLIORÉE
   */
  updateVisibleSteps(): void {
    const totalSteps = this.steps.length;
    const maxVisible = this.groupSize;
    let start = this.activeStepIndex;

    if (this.activeStepIndex >= this.currentIndex + maxVisible) {
      this.currentIndex = Math.max(0, this.activeStepIndex - maxVisible + 1);
    }

    if (start < 0) start = 0;
    this.currentIndex = start;
    this.visibleSteps = this.steps.slice(start, start + maxVisible);
  }

  nextStep(): void {
    if (!this.isStepValid(this.activeStepIndex)) {
      this.showNotification('warning', 'Validation requise', 'Veuillez compléter les champs obligatoires avant de continuer');
      return;
    }

    this.savePartial();
    console.log(this.steps[this.activeStepIndex].key, '✔ Étape validée');
    
    if (this.activeStepIndex < this.steps.length - 1) {
      this.activeStepIndex++;
      this.showNotification('info', 'Étape suivante', `Passage à l'étape: ${this.steps[this.activeStepIndex].title}`, 2000);
      this.updateVisibleSteps();
    } else {
      this.finalize();
    }
  }

  previousStep(): void {
    if (this.activeStepIndex > 0) {
      this.savePartial();
      this.activeStepIndex--;
      this.updateVisibleSteps();
    }
  }

  jumpToStep(index: number): void {
    if (index >= 0 && index < this.steps.length) {
      // Vérifier si on peut sauter vers cette étape
      const canJump = this.canJumpToStep(index);
      
      if (canJump) {
        this.savePartial();
        this.activeStepIndex = index;
        this.updateVisibleSteps();
        this.showNotification('info', 'Navigation', `Passage direct à l'étape: ${this.steps[index].title}`);
      } else {
        this.showNotification('warning', 'Navigation impossible', 'Veuillez compléter les étapes précédentes avant de sauter');
      }
    }
  }

  canJumpToStep(targetIndex: number): boolean {
    // Permettre de revenir en arrière, mais limiter les sauts vers l'avant
    if (targetIndex <= this.activeStepIndex) return true;
    
    // Vérifier la validité des étapes intermédiaires
    for (let i = this.activeStepIndex; i < targetIndex; i++) {
      if (!this.isStepValid(i)) {
        return false;
      }
    }
    return true;
  }

  isStepValid(stepIndex: number): boolean {
    const stepForm = this.steps[stepIndex]?.form;
    if (!stepForm) return true;
    
    if (stepForm.invalid) {
      stepForm.markAllAsTouched();
      
      // Identifier les champs en erreur pour un feedback précis
      const invalidFields = this.getInvalidFields(stepForm);
      if (invalidFields.length > 0) {
        this.showNotification('warning', 'Champs incomplets', `${invalidFields.length} champ(s) requirent votre attention`);
      }
      
      return false;
    }
    return true;
  }

  private getInvalidFields(form: FormGroup): string[] {
    const invalidFields: string[] = [];
    
    const findInvalid = (control: any, path: string = '') => {
      if (control instanceof FormGroup) {
        Object.keys(control.controls).forEach(key => {
          findInvalid(control.controls[key], path ? `${path}.${key}` : key);
        });
      } else if (control instanceof FormControl && control.invalid) {
        invalidFields.push(path || 'Champ');
      }
    };
    
    findInvalid(form);
    return invalidFields;
  }

  /**
   * FONCTIONS PRINCIPALES
   */
  resetStepper(): void {
  if (!this.showResetConfirmation) {
    this.showResetConfirmation = true;
    setTimeout(() => {
      this.showResetConfirmation = false;
    }, 3000);
    return;
  }

  // Logique de réinitialisation existante
  this.activeStepIndex = 0;
  this.currentIndex = 0;
  this.updateVisibleSteps();
  this.dossierForm.reset();
  this.showResetConfirmation = false;
  
  this.showNotification('success', 'Dossier réinitialisé', 'Tous les champs ont été réinitialisés');
}

  finalize(): void {
    this.savePartial().then(() => {
      this.showNotification('success', 'Dossier complété', 'Le dossier médical a été entièrement complété et sauvegardé');
      
      // Notification système pour le dossier complété
      this.notificationService.createNotification({
        type: 'DOSSIER_MEDICAL',
        titre: 'Dossier médical complété',
        message: `Le dossier médical de ${this.currentPatient?.nom} a été entièrement complété`,
        utilisateurId: this.authService.getUser().id,
        lien: `/dossier-medical/${this.patientId}`
      }).subscribe();

      // Redirection après un délai pour voir la notification
      setTimeout(() => {
        this.router.navigate(['/tournee-optimisee']);
      }, 2000);
    });
  }

  /**
   * GESTIONNAIRES D'ÉVÉNEMENTS
   */
  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges) {
      event.preventDefault();
      event.returnValue = 'Vous avez des modifications non sauvegardées. Êtes-vous sûr de vouloir quitter ?';
    }
  }

  /**
   * GETTERS
   */
  get infosForm(): FormGroup { return this.dossierForm.get('infos') as FormGroup; }
  get diagnosticMedicalForm(): FormGroup { return this.dossierForm.get('diagnosticMedical') as FormGroup; }
  get antecedentsForm(): FormGroup { return this.dossierForm.get('antecedents') as FormGroup; }
  get examenCliniqueForm(): FormGroup { return this.dossierForm.get('examenClinique') as FormGroup; }
  get examensComplementairesForm(): FormGroup { return this.dossierForm.get('examensComplementaires') as FormGroup; }
  get traitementsForm(): FormGroup { return this.dossierForm.get('traitements') as FormGroup; }
  get evolutionSuiviForm(): FormGroup { return this.dossierForm.get('evolutionSuivi') as FormGroup; }
  get correspondancesForm(): FormGroup { return this.dossierForm.get('correspondances') as FormGroup; }

  get diagnosticMedical() {
    const diagGroup = this.dossierForm.get('diagnosticMedical') as FormGroup;
    return {
      diagnosticPrincipal: diagGroup.get('diagnosticPrincipal')?.value,
      diagnosticsSecondaires: diagGroup.get('diagnosticsSecondaires')?.value,
      codePrincipal: diagGroup.get('codePrincipal')?.value,
      systemeCodification: diagGroup.get('systemeCodification')?.value
    };
  }

  getStepIcon(key: string): string {
    const step = this.steps.find(s => s.key === key);
    return step?.icon || 'bi-circle';
  }

  getStepColor(key: string): string {
    const step = this.steps.find(s => s.key === key);
    return step?.color || 'gray';
  }

  getStepCompletion(key: string): number {
    const stepStats = this.completionStats.stepCompletion.find(s => 
      s.step === this.steps.find(step => step.key === key)?.title
    );
    return stepStats?.percentage || 0;
  }

  setupPhoneValidation(): void {
    const indicatif = this.infosForm.get('indicatifUrgence')?.value;
    const telControl = this.infosForm.get('telPersonneUrgence') as FormControl;
    const selected = this.countryCallingCodes.find(c => c.code === indicatif);
    const countryCodeISO = selected?.countryCode;

    telControl.setValidators([
      Validators.required,
      (control) => {
        const fullNumber = indicatif + control.value;
        if (!fullNumber) return null;
        const valid = this.phoneRegexService.isValidPhoneNumber(fullNumber, countryCodeISO);
        return valid ? null : { invalidPhone: true };
      },
    ]);
    telControl.updateValueAndValidity();
  }

  getIndicatifFromNumber(phone: string): string {
    const code = this.countryCallingCodes.find(c => phone.startsWith(c.code));
    return code ? code.code : '';
  }

  stripIndicatifFromNumber(phone: string): string {
    const code = this.countryCallingCodes.find(c => phone.startsWith(c.code));
    return code ? phone.slice(code.code.length) : phone;
  }

  // Reste du code existant (patchForm, formatExamens, etc.)...
  patchForm(dossier: DossierMedical) {
    // Implémentation existante...
    const currentUser = this.authService.getUser();
    if (!currentUser || !currentUser.id) {
      console.error("⚠️ Impossible de récupérer l'utilisateur connecté.");
      return;
    }

    this.dossierForm.patchValue({
      infos: {
        couvertureSociale: dossier.couvertureSociale,
        personneUrgence: dossier.personneUrgence,
        indicatifUrgence: dossier.telPersonneUrgence
          ? this.getIndicatifFromNumber(dossier.telPersonneUrgence)
          : '',
        telPersonneUrgence: dossier.telPersonneUrgence
          ? this.stripIndicatifFromNumber(dossier.telPersonneUrgence)
          : '',
      },
      antecedents: dossier.antecedents || {},
      examenClinique: dossier.examenClinique || {},
      examensComplementaires: dossier.examensComplementaires || {},
      traitements: dossier.traitements || {},
      diagnosticMedical: dossier.diagnosticMedical || {
        diagnosticPrincipal: '',
        codePrincipal: '',
        systemeCodification: 'ICD-10',
        diagnosticsSecondaires: []
      },
      evolutionSuivi: dossier.evolutionSuivi || {},
      correspondances: {
        compteRenduHospitalisation: {
          dateAdmission: dossier.correspondances?.compteRenduHospitalisation?.dateAdmission || '',
          dateSortie: dossier.correspondances?.compteRenduHospitalisation?.dateSortie || '',
          diagnosticAdmission: dossier.correspondances?.compteRenduHospitalisation?.diagnosticAdmission || '',
          diagnosticSortie: dossier.correspondances?.compteRenduHospitalisation?.diagnosticSortie || '',
          examensEffectues: this.formatExamens(dossier),
          traitements: this.formatTraitements(dossier.traitements),
          evolution: this.formatEvolutions(dossier.evolutionSuivi),
          recommandationsSortie: dossier.correspondances?.compteRenduHospitalisation?.recommandationsSortie || [],
          dateRedaction: dossier.correspondances?.compteRenduHospitalisation?.dateRedaction || new Date(),
          auteur: currentUser,
          destinataire: dossier.correspondances?.compteRenduHospitalisation?.destinataire || null,
          patient: this.currentPatient
        },
        compteRenduOperatoire: {
          nomIntervention: dossier.correspondances?.compteRenduOperatoire?.nomIntervention || '',
          indicationOperatoire: dossier.correspondances?.compteRenduOperatoire?.indicationOperatoire || '',
          descriptionActe: dossier.correspondances?.compteRenduOperatoire?.descriptionActe || '',
          conclusion: dossier.correspondances?.compteRenduOperatoire?.conclusion || '',
          complications: dossier.correspondances?.compteRenduOperatoire?.complications || [],
          auteur: currentUser,
          destinataire: dossier.correspondances?.compteRenduHospitalisation?.destinataire || null,
          patient: this.currentPatient
        },
      }
    });
  }

  public formatExamens(dossier: DossierMedical): string[] {
    const results: string[] = [];
    if(dossier.examenClinique) {
      const ec = dossier.examenClinique;
      if (ec.poids) results.push(`Poids: ${ec.poids} kg`);
      if (ec.taille) results.push(`Taille: ${ec.taille} cm`);
      if (ec.tensionArterielle) results.push(`Tension artérielle: ${ec.tensionArterielle}`);
      if (ec.temperature) results.push(`Température: ${ec.temperature} °C`);
      if (ec.frequenceCardiaque) results.push(`Fréquence cardiaque: ${ec.frequenceCardiaque} bpm`);
      if (ec.saturationOxygene) results.push(`Saturation en oxygène: ${ec.saturationOxygene}%`);
      if (ec.bilanPhysique) {
        ec.bilanPhysique.forEach((value, key) => {
          results.push(`Bilan ${key}: ${value}`);
        });
      }
      if (ec.observations && ec.observations.length > 0) {
        results.push('Observations: ' + ec.observations.join(', '));
      }
    }

    if(dossier.examensComplementaires){
      const ex = dossier.examensComplementaires;
      Object.entries(ex).forEach(([type, liste]) => {
        if (Array.isArray(liste) && liste.length > 0) {
          results.push(`${type.charAt(0).toUpperCase() + type.slice(1)}: ${liste.join(', ')}`);
        }
      });
    }

    return results;
  }

  private formatTraitements(traitements: TraitementPrescription | undefined): string[] {
    if (!traitements) return [];

    const formatted: string[] = [];
    traitements.medicaments?.forEach(med => {
      formatted.push(`${med.nom} : ${med.posologie} (${med.voie}, ${med.duree} jours)`)
    })

    traitements.interventions?.forEach(interv => {
      formatted.push(`${interv.nom} : ${interv.objectif || 'Objectif non spécifié'}`)
    })

    traitements.soinsParamedicaux?.forEach(soin => {
      formatted.push(`${soin.typeSoin} : ${soin.frequence}`)
    })

    return formatted;
  }

  private formatEvolutions(evolution: EvolutionSuivi | undefined): string[] {
    return evolution?.notesEvolution || [];
  }

  // Conditions UI
  get isFirstStep(): boolean { return this.activeStepIndex === 0; }
  get isLastStep(): boolean { return this.activeStepIndex === this.steps.length - 1; }
  get visibleActiveIndex(): number { return this.activeStepIndex - this.currentIndex; }


  // Méthodes supplémentaires pour le composant
isStepCompleted(stepIndex: number): boolean {
  const step = this.steps[stepIndex];
  return step.form.valid && step.form.dirty;
}

get completionPercentage(): number {
  const validSteps = this.steps.filter(step => step.form.valid).length;
  return Math.round((validSteps / this.steps.length) * 100);
}

// Gestion de la confirmation de réinitialisation
showResetConfirmation = false;



// État de sauvegarde

// Méthodes pour le header des étapes
getProgressGradient(stepKey: string): string {
  const gradients: { [key: string]: string } = {
    'infos': 'linear-gradient(135deg, #667eea, #764ba2)',
    'antecedents': 'linear-gradient(135deg, #10b981, #34d399)',
    'examenClinique': 'linear-gradient(135deg, #f59e0b, #fbbf24)',
    'examensComplementaires': 'linear-gradient(135deg, #8b5cf6, #a78bfa)',
    'traitements': 'linear-gradient(135deg, #ec4899, #f472b6)',
    'diagnosticMedical': 'linear-gradient(135deg, #06b6d4, #22d3ee)',
    'evolutionSuivi': 'linear-gradient(135deg, #84cc16, #a3e635)',
    'correspondances': 'linear-gradient(135deg, #f97316, #fb923c)'
  };
  return gradients[stepKey] || 'linear-gradient(135deg, #6b7280, #9ca3af)';
}

getCompletionAngle(form: FormGroup): number {
  if (!form) return 0;
  
  const controls = Object.keys(form.controls);
  const validControls = controls.filter(key => form.get(key)?.valid).length;
  const completion = controls.length > 0 ? (validControls / controls.length) * 360 : 0;
  
  return completion;
}

getFormCompletion(form: FormGroup): number {
  if (!form) return 0;
  
  const controls = Object.keys(form.controls);
  if (controls.length === 0) return 0;
  
  const validControls = controls.filter(key => {
    const control = form.get(key);
    return control?.valid && control?.dirty;
  }).length;
  
  return Math.round((validControls / controls.length) * 100);
}

getStatusIcon(form: FormGroup): string {
  if (form.pending) return 'bi bi-hourglass-split';
  if (form.valid) return 'bi bi-check-circle-fill';
  if (form.invalid && form.dirty) return 'bi bi-exclamation-circle-fill';
  return 'bi bi-circle';
}

getStatusText(form: FormGroup): string {
  if (form.pending) return 'En cours';
  if (form.valid) return 'Complété';
  if (form.invalid && form.dirty) return 'Erreurs';
  return 'Non commencé';
}

// isStepCompleted(stepIndex: number): boolean {
//   const step = this.steps[stepIndex];
//   return step?.form?.valid && step?.form?.dirty;
// }

isStepRequired(step: any): boolean {
  // Logique pour déterminer si l'étape est requise
  const requiredSteps = ['infos', 'antecedents', 'examenClinique'];
  return requiredSteps.includes(step.key);
}

}