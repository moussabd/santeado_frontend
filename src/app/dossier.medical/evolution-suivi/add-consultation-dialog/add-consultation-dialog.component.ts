import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from "@angular/material/dialog";
import { map, Observable, startWith, switchMap } from 'rxjs';
import { ProSante } from '../../../interfaces/pro-sante';
import { ProSanteService } from '../../../services/pro-sante/pro-sante.service';

// Import Material modules
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-add-consultation-dialog',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatAutocompleteModule
  ],
  templateUrl: './add-consultation-dialog.component.html',
  styleUrls: ['./add-consultation-dialog.component.css']
})
export class AddConsultationDialogComponent implements OnInit {
  form!: FormGroup;
  medecinControl = new FormControl('', Validators.required);
  medecins$: Observable<ProSante[]> | undefined;

  constructor(
    private fb: FormBuilder,
    private proSanteService: ProSanteService,
    private dialogRef: MatDialogRef<AddConsultationDialogComponent>
  ) {
    this.form = this.fb.group({
      date: [new Date().toISOString().split('T')[0], Validators.required],
      medecin: this.medecinControl,
      resume: ['', [Validators.required, Validators.minLength(10)]],
    });
  }

  ngOnInit(): void {
    this.medecins$ = this.medecinControl.valueChanges.pipe(
      startWith(''),
      switchMap(value => {
        const searchTerm = typeof value === 'string' ? value : '';
        return this.proSanteService.getPros(searchTerm).pipe(
          map(response => {
            console.log('Résultats reçus:', response);
            return response;
          })
        );
      })
    );
  }

  displayMedecin(medecin: ProSante): string {
    return medecin ? `${medecin.nom} (${medecin.specialite})` : '';
  }

  save() {
    if (this.form.valid) {
      this.dialogRef.close(this.form.value);
    } else {
      this.form.markAllAsTouched();
    }
  }

  cancel() {
    this.dialogRef.close(null);
  }
}