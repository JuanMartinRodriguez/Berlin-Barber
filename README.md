# Berlin Barber

Aplicación de reservas y panel de gestión para Berlin Barber.

## Enlaces de producción

- Reservas públicas: `https://berlinbarber.site/`
- Acceso del equipo: `https://berlinbarber.site/login`

## Desarrollo local seguro

Para revisar o modificar el diseño sin acceder a información real:

```bash
npm ci
npm run dev:demo -- --host
```

Vite mostrará la dirección local, normalmente `http://localhost:5173/`.

- La reserva pública usa datos ficticios.
- `http://localhost:5173/login` abre un panel completo de demostración.
- Agenda, Caja, Horarios, Servicios, Equipo y Ajustes pueden revisarse visualmente.
- Este modo no inicia sesión ni escribe en Supabase.

No copies las variables de producción para realizar cambios visuales. Si en el futuro se necesita probar la integración completa, se debe crear un proyecto de Supabase separado para desarrollo y copiar `.env.example` como `.env.local` con las credenciales de ese proyecto.

## Comprobaciones antes de publicar

```bash
npm run lint
npm run build
```

Railway construye la rama `main` utilizando `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` configuradas en el servicio.

## Primer acceso del dueño

Con la base de producción vacía, el dueño debe:

1. Abrir `https://berlinbarber.site/login`.
2. Elegir **Crear cuenta**.
3. Confirmar su correo si Supabase lo solicita.
4. Iniciar sesión y completar el nombre de la barbería y su nombre.
5. Configurar servicios, horarios, WhatsApp y dirección.
6. Invitar al segundo barbero desde **Equipo**.

Cuando ya existe una barbería, la opción **Crear cuenta** se oculta automáticamente y solo queda el inicio de sesión.

## Propiedad y mantenimiento

El dueño conserva su propia cuenta de la aplicación. El mantenimiento técnico se realiza mediante accesos separados a GitHub, Railway, Supabase y Cloudflare; nunca compartiendo la contraseña del dueño.
