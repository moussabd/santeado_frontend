import { Component } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { CourbeClinique } from '../../../interfaces/courbe.clinique';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-add-courbe-dialog',
  imports: [
    CommonModule,
    ReactiveFormsModule
  ],
  templateUrl: './add-courbe-dialog.component.html',
  styleUrls: ['./add-courbe-dialog.component.css']
})
export class AddCourbeDialogComponent {
    form!: FormGroup;

    constructor(
      private fb: FormBuilder,
      private dialogRef: MatDialogRef<AddCourbeDialogComponent>
    ) {
      this.form = this.fb.group({
        type: ['', [Validators.required, Validators.minLength(2)]],
        mesures: this.fb.array([
          this.createMesureGroup()
        ])
      });
    }

    get mesures(): FormArray {
      return this.form.get('mesures') as FormArray;
    }

    createMesureGroup(): FormGroup {
      return this.fb.group({
        date: [new Date().toISOString().split('T')[0], Validators.required],
        valeur: [null, [Validators.required, Validators.min(0)]]
      });
    }

    addMesure() {
      this.mesures.push(this.createMesureGroup());
    }

    removeMesure(index: number) {
      if (this.mesures.length > 1) {
        this.mesures.removeAt(index);
      }
    }

    save() {
      if (this.form.valid) {
        // S'assurer que toutes les valeurs sont valides
        const courbe: CourbeClinique = {
          type: this.form.value.type,
          mesures: this.form.value.mesures.map((m: any) => ({
            date: m.date,
            valeur: parseFloat(m.valeur)
          }))
        };
        this.dialogRef.close(courbe);
      } else {
        this.form.markAllAsTouched();
      }
    }

    cancel() {
      this.dialogRef.close(null);
    }
}