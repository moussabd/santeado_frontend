import { Component, Input, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { debounceTime, Observable, of, switchMap } from 'rxjs';
import { IcdService } from '../../services/icd/icd.service';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from "@angular/material/icon";

interface IcdCode {
  code: string;
  title: string;
  description: string;
}

@Component({
  selector: 'app-diagnostic-medical',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatChipsModule,
    MatButtonModule,
    MatInputModule,
    MatAutocompleteModule,
    MatSelectModule,
    MatIconModule
  ],
  templateUrl: './diagnostic-medical.component.html',
  styleUrls: ['./diagnostic-medical.component.css']
})
export class DiagnosticMedicalComponent implements OnInit {
    @Input() form!: FormGroup;
    filteredCodes$!: Observable<IcdCode[]>;
    secondaryControl = new FormControl('', Validators.required);
    maxSecondaryDiagnostics = 10;

    constructor(private fb: FormBuilder, private icdService: IcdService) {}

    ngOnInit(): void {
      this.filteredCodes$ = this.form.get('codePrincipal')!.valueChanges.pipe(
        debounceTime(300),
        switchMap(value => this.searchICDCodes(value))
      );
    }

    addSecondary(): void {
      const value = this.secondaryControl.value?.trim();
      if (value && this.canAddMore()) {
        this.diagnosticsSecondaires.push(this.fb.control(value, Validators.required));
        this.secondaryControl.reset();
      }
    }
  
    removeSecondary(index: number): void {
      this.diagnosticsSecondaires.removeAt(index);
    }

    clearAllSecondary(): void {
      this.diagnosticsSecondaires.clear();
    }

    get diagnosticsSecondaires(): FormArray {
      return this.form.get('diagnosticsSecondaires') as FormArray;
    }

    // Méthodes pour la gestion de l'UI
    isNearLimit(): boolean {
      return this.diagnosticsSecondaires.length >= this.maxSecondaryDiagnostics * 0.8;
    }

    canAddMore(): boolean {
      return this.diagnosticsSecondaires.length < this.maxSecondaryDiagnostics;
    }

    getProgressPercentage(): number {
      return (this.diagnosticsSecondaires.length / this.maxSecondaryDiagnostics) * 100;
    }

    getRemainingItems(): number {
      return this.maxSecondaryDiagnostics - this.diagnosticsSecondaires.length;
    }

    shouldShowError(): boolean {
      return this.secondaryControl.invalid && this.secondaryControl.touched;
    }

    getFieldError(): string {
      if (this.secondaryControl.hasError('required')) {
        return 'Ce champ est requis';
      }
      return 'Erreur de saisie';
    }

    validateForm(): void {
      // Implémentez la validation du formulaire
      console.log('Validation du diagnostic médical');
    }

    private searchICDCodes(query: string): Observable<any[]> {
      if (!query || query.length < 2) return of([]);
      const system = this.form.get('systemeCodification')?.value;
      if (system === 'ICD-11') {
          return this.icdService.searchICD11Codes(query);
      } else if (system === 'ICD-10') {
          return this.icdService.searchICD10Codes(query);
      } else {
          return of([]);
      }
    }

    selectCode(item: any): void {
      this.form.get('codePrincipal')?.setValue(item.code);
      this.form.get('diagnosticPrincipal')?.setValue(item.title);
    }
}