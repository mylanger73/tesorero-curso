# Tesorero Curso (con Supabase)

App web para gestión de cuotas, pagos y gastos de cursos escolares, con:
- Autenticación por magic link (sin contraseñas)
- Base de datos en Supabase (datos en la nube)
- Los apoderados pueden entrar y ver solo los pagos de sus hijos

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:5173

## Variables de entorno

El archivo `.env` debe tener:

```
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

## Desplegar en Vercel

1. Sube este código a GitHub
2. En Vercel: New Project → Import desde GitHub
3. Agregar variables de entorno (las mismas del `.env`)
4. Deploy

## Invitar apoderados

1. Ve a Supabase → Authentication → Users
2. En la app, edita un alumno y pon el correo del apoderado en el campo "email"
3. Para que el apoderado vea los datos: debe ingresar con ese correo en la app (magic link)
4. En SQL Editor de Supabase, vincular manualmente:
   ```sql
   update alumnos set apoderado_user_id = (select id from auth.users where email = 'correo@ejemplo.cl')
   where email = 'correo@ejemplo.cl';
   ```
