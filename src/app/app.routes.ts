import { Routes } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';
import { HomeComponent } from './home/home.component';
import { TourneeOptimiseeComponent } from './tournee-optimisee/tournee-optimisee.component';
import { CalendarRendezvousComponent } from './calendar-rendezvous/calendar-rendezvous.component';
import { DossierMedicalComponent } from './dossier.medical/dossier.medical.component';
import { JitsiMeetComponent } from './jitsi-meet/jitsi-meet.component';
import { DossierHistorique } from './dossier-historique/dossier-historique';
import { DossierDetail } from './dossier-detail/dossier-detail';
import { PaiementComponent } from './paiement.component/paiement.component';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard';
import { AuthGuard } from './core/guards/auth.guard';
import { ProSanteGuard } from './core/guards/pro.sante.guard';


export const routes: Routes = [
    {
        path: 'login',
        component:LoginComponent
    },
    {
        path: 'register',
        component: RegisterComponent
    },
    {
        path: 'home',
        component: HomeComponent
    },
    {
        path: 'tournee-optimisee',
        component: TourneeOptimiseeComponent,
        canActivate: [AuthGuard, ProSanteGuard]
    },
    {
        path: 'rdv',
        component: CalendarRendezvousComponent
    },
    {
        path: 'medical-dossier/:id',
        component: DossierMedicalComponent
    },
        {
        path: 'jitsi',
        component: JitsiMeetComponent
    },
    { path: 'dossiers-historique', component: DossierHistorique },
    { path: 'dossier/:id', component: DossierDetail },
    { path: 'paiement/:id', component: PaiementComponent },
     {
        path: 'admin',
        // canActivate: [AdminGuard],
        children: [
            {
                path: 'dashboard',
                component: AdminDashboardComponent
            },
            {
                path: '',
                redirectTo: 'dashboard',
                pathMatch: 'full'
            }
        ]
    },
    { path: '', redirectTo: '/login', pathMatch: 'full' },

];
