# Reparte

Divide tu sueldo o quincena en Gastos, Gustos, Ahorro y Emergencia. Disponible en español e inglés.

*Split your paycheck into Needs, Wants, Savings and Emergency. Available in Spanish and English.*

## Probar en tu computadora

```bash
npm install
npm run dev
```

Sin claves de Supabase abre en **modo demo** (sin login y sin guardar).

## Conectar Supabase (login)

1. Crea un proyecto en https://supabase.com
2. En **SQL Editor**, pega y ejecuta `supabase/schema.sql`.
   Ejecuta también `supabase/ingresos.sql` (historial de sueldos).
3. Copia `.env.example` a `.env.local` y pon la URL y la *publishable key* del proyecto.
4. En **Authentication → URL Configuration**, agrega `http://localhost:3000/auth/callback` (y luego la de tu dominio).
5. Reinicia `npm run dev`.

## Instalar en el celular

Publica la app (por ejemplo en Vercel, con las dos variables de `.env.local`) y abre el enlace en el celu:

- **iPhone (Safari):** Compartir → Agregar a inicio.
- **Android (Chrome):** menú ⋮ → Instalar app.

La versión anterior de una sola página quedó en `index.html`.

## Chat con Claude / Claude chat

Agrega dos variables en `.env.local` y en Render → Environment (nunca en `.env.example` ni con `NEXT_PUBLIC_`):

```
ANTHROPIC_API_KEY=   # https://platform.claude.com
CHAT_CORREOS=        # correos que pueden usar el chat, separados por coma
```

Cada mensaje gasta créditos de tu cuenta de la API. Sin `CHAT_CORREOS` el chat queda apagado.

## Ingresos extra / Extra income

Antes de publicar esta versión, corre una vez `supabase/extras.sql` `supabase/fijos.sql` y `supabase/traspasos.sql` en Supabase → SQL Editor.
