import { Component } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent {
  error: string | null = null;
  loginForm: ReturnType<FormBuilder['group']>;

  constructor(private fb: FormBuilder, private auth: AuthService, private router: Router) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      motDePasse: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  onSubmit() {
    if (this.loginForm.valid) {
      this.auth.login(this.loginForm.value).subscribe({
        next: res => {
          console.log('Login successful', res);

          // Sauvegarde du token et du user
          this.auth.saveToken(res.token, res.user.role, true);
          this.auth.saveUser(res.user);

          const role = res.user.role;
          console.log('Role:', role);

          // 🔥 Gestion des rôles + Redirection
          if (role === 'ADMIN') {
            this.router.navigate(['/admin/dashboard']);
          } else if (role === 'PATIENT') {
            this.router.navigate(['/home']);
          } else {
            // PRO_SANTE / INFIRMIER / AUTRE
            this.router.navigate(['/tournee-optimisee']);
          }
        },
        error: (err) => {
          this.error = 'Identifiants incorrects. Veuillez réessayer.';
          console.error(err);
        }
      });
    } else {
      this.error = 'Veuillez remplir correctement le formulaire.';
    }
  }
}
