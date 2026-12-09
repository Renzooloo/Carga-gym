# CARGA

**Web app progresiva (PWA) mobile-first para registrar entrenamientos de fuerza, controlar cargas y estructurar rutinas con IA.**

[![Demo en vivo](https://img.shields.io/badge/Demo-cargagym.vercel.app-F2C94C?style=for-the-badge&logo=vercel&logoColor=black)](https://cargagym.vercel.app)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?logo=supabase&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-Deploy-000000?logo=vercel&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Offline-5A0FC8)

CARGA resuelve un problema concreto: en el gimnasio necesitás registrar pesos rápido, sin fricción y con el celular en la mano. La app combina una sesión de entrenamiento guiada, historial de cargas, planificación de rutinas y un importador inteligente que convierte la respuesta de una IA en una rutina estructurada y validada.

---

## Capturas

### Flujo de entrenamiento

| Inicio | Entrenamiento | Progreso | Resumen |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/inicio.png" alt="Pantalla de inicio de CARGA" width="220" /> | <img src="docs/screenshots/entrenamiento.png" alt="Entrenamiento activo" width="220" /> | <img src="docs/screenshots/progreso.png" alt="Progreso de la rutina" width="220" /> | <img src="docs/screenshots/resumen.png" alt="Resumen de la sesión" width="220" /> |

### Generación con IA, edición y respaldo

| Prompt para IA | Importador | Editor | Respaldo |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/ia-prompt.png" alt="Asistente de prompt para IA" width="220" /> | <img src="docs/screenshots/importador.png" alt="Importador de rutinas con IA" width="220" /> | <img src="docs/screenshots/editor.png" alt="Editor de días y ejercicios" width="220" /> | <img src="docs/screenshots/respaldo.png" alt="Respaldo y sincronización" width="220" /> |

---

## Funcionalidades principales

### Registro en vivo en el gimnasio

- **Carga rápida de pesos** con input vacío cuando el valor es `0` (sin anteponer ceros), soporte de decimales y normalización al guardar.
- **Notas técnicas de alta legibilidad** en el panel del ejercicio activo, con borde de acento y contraste optimizado.
- **Cronómetro de sesión y descanso** con avisos, extensión y salto de descanso.
- **Saltar, completar y volver** a cualquier ejercicio sin perder el orden del entrenamiento.
- **Módulo opcional de cardio** al finalizar la sesión, con tipo, minutos y estado de finalización.

### Generación e importación inteligente de rutinas

- **Asistente de prompts listo para ChatGPT y Gemini**, con reglas de formato y ejemplos de respuesta.
- **Validación estricta del JSON** generado por la IA: estructura, días, ejercicios, series, repeticiones, bloques, notas y pesos.
- **Importación desde backup o respuesta de IA** con límites de tamaño y sanitización de textos.
- **Arranque desde cero o en una semana/día ya avanzados**, eligiendo el punto de partida dentro del flujo de importación.

### Edición y seguimiento

- **Editor personalizado** de días, bloques musculares, series, repeticiones y cargas.
- **Resumen de actividad**, historial de sesiones y evolución de pesos por ejercicio.
- **Ciclos de entrenamiento** con avance automático, cierre de ciclo y renovación de rutina.

### Cuenta, sincronización y respaldo

- **Google Auth + Supabase** para sincronizar rutina e historial entre dispositivos.
- **Exportación e importación de respaldos `.json`** para conservar una copia local completa.
- **PWA instalable** en Android e iOS con funcionamiento offline y actualizaciones controladas.

---

## Arquitectura y seguridad

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, Vite 8, CSS propio, Lucide React |
| Estado | Context + reducer con persistencia en `localStorage` |
| Backend / Auth | Supabase (PostgreSQL, Auth con Google, RLS) |
| Serverless | Vercel Functions (`api/`) |
| Email | Nodemailer sobre SMTP |
| PWA | `vite-plugin-pwa` + Workbox |

- **Aislamiento de datos por usuario** mediante **Row Level Security (RLS)** en PostgreSQL: cada usuario accede únicamente a sus propios registros.
- **Funciones RPC con validación de identidad** y `SECURITY DEFINER` para operaciones sensibles, como métricas administrativas.
- **Endpoints serverless** que validan el token de Supabase (`auth.getUser`) o un secreto de webhook, método HTTP y formato de entrada.
- **Sanitización de inputs**: límites de longitud, validación de JSON importado, escape de HTML en correos y descarte de datos inválidos antes de persistir.
- **Cabeceras HTTP de seguridad** configuradas en [`vercel.json`](vercel.json): `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`.
- **Sin secretos en el cliente**: las variables `VITE_*` solo contienen valores públicos; las credenciales SMTP y el secreto de webhook viven exclusivamente en el servidor.

---

## Instalación y desarrollo local

Requisitos: **Node.js 20.19+** (recomendado 22 o superior) y npm.

```bash
# 1. Clonar el repositorio
git clone https://github.com/<tu-usuario>/carga-rutinas.git
cd carga-rutinas

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env.local
# En Windows PowerShell:
# Copy-Item .env.example .env.local

# 4. Completar .env.local con tus credenciales
# 5. Levantar el servidor de desarrollo
npm run dev
```

La app queda disponible en `http://localhost:5173`.

### Variables de entorno

| Variable | Ámbito | Descripción |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Cliente | URL pública del proyecto de Supabase. |
| `VITE_SUPABASE_ANON_KEY` | Cliente | Clave pública (anon/publishable) de Supabase. |
| `SMTP_USER` | Servidor | Cuenta SMTP para el correo de bienvenida. |
| `SMTP_PASS` | Servidor | Contraseña o app password del SMTP. |
| `WEBHOOK_SECRET` | Servidor | Secreto para invocar el endpoint por webhook. |

> Las variables `VITE_*` se incluyen en el bundle público. Nunca pongas `service_role`, contraseñas SMTP ni secretos privados con ese prefijo.

### Build de producción

```bash
npm run build
npm run preview
```

El resultado queda en `dist/`. Para probar la PWA (service worker, instalación y modo offline) usá `npm run preview` o un servidor sobre `localhost`/HTTPS.

### Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo con HMR. |
| `npm run build` | Build de producción en `dist/`. |
| `npm run preview` | Previsualización local del build. |
| `npm run icons` | Regenera los iconos PWA desde `public/plate.svg`. |

---

## Estructura del proyecto

```
api/                 Función serverless para el correo de bienvenida
docs/screenshots/    Capturas usadas en este README
public/              Iconos, favicon y assets estáticos
scripts/             Generación de iconos PWA
src/
  components/        UI: hojas, rueda de peso, editor, importador, notas
  data/              Catálogo de ejercicios y datos auxiliares
  lib/               Esquema, storage, Supabase, backup, IA y utilidades
  screens/           Hoy, Plan, Respaldo, Resumen y Entrenamiento
  state/             Reducer y proveedor de estado global
  styles/            Tokens, base y estilos por pantalla/componente
vercel.json          Cabeceras HTTP de seguridad
```

---

## Licencia

Distribuido bajo licencia **MIT**. Ver [`LICENSE`](LICENSE) para más detalles.

Hecho por **Renzo Masciangelo Dotto**.
