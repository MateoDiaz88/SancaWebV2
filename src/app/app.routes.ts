import { Routes } from '@angular/router';
import { adminGuard } from './guard/admin-guard/admin-guard';
import { authGuard } from './guard/auth-guard/auth-guard';

export const routes: Routes = [

    {
        path: "",
        loadComponent: () => import("./pages/home/home").then(m => m.Home)
    },
    {
        path: "login",
        loadComponent: () => import("./pages/login/login").then(m => m.Login)
    }, {
        path: "admin",
        loadComponent: () => import("./pages/admin/admin").then(m => m.Admin),
        canActivate: [adminGuard]
    },
    {
        path: "app",
        loadComponent: () => import("./pages/usuario/usuario").then(m => m.Usuario),
        canActivate: [authGuard]
        
    }
   
];
