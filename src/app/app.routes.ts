import { Routes } from '@angular/router';
import { adminGuard } from './guard/admin-guard/admin-guard';
import { authGuard } from './guard/auth-guard/auth-guard';

// Cada pantalla se carga bajo demanda (loadComponent): la portada no descarga el código de los paneles.
// Los guards son solo una capa de UX; la seguridad real está en Supabase (RLS y funciones security definer).
export const routes: Routes = [

    // Portada pública: quienes somos, ramas y contacto.
    {
        path: "",
        loadComponent: () => import("./pages/home/home").then(m => m.Home)
    },
    // Línea de tiempo pública con la historia del grupo.
    {
        path: "historia",
        loadComponent: () => import("./pages/historia/historia").then(m => m.Historia)
    },
    {
        path: "login",
        loadComponent: () => import("./pages/login/login").then(m => m.Login)
    },
    // Panel de administración: requiere sesión y rol admin.
    {
        path: "admin",
        loadComponent: () => import("./pages/admin/admin").then(m => m.Admin),
        canActivate: [adminGuard]
    },
    // Panel del protagonista/educador: alcanza con tener sesión activa.
    {
        path: "app",
        loadComponent: () => import("./pages/usuario/usuario").then(m => m.Usuario),
        canActivate: [authGuard]
        
    },
    // Cualquier URL que no coincida con las anteriores: página 404.
    // Tiene que quedar siempre al final, porque '**' atrapa todo.
    {
        path: "**",
        loadComponent: () => import("./pages/not-found/not-found").then(m => m.NotFound)
    }
   
];
