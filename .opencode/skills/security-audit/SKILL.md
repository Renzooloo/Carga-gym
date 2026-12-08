---
name: security-audit
description: Audita y endurece aplicaciones React, Vite, Supabase y Vercel contra exposición de secretos, fallos de autorización, XSS e inyecciones.
---

# Security audit (React + Vite + Supabase + Vercel)

Usá esta skill cuando haya que revisar la seguridad del proyecto, antes de publicar cambios sensibles o cuando se agreguen endpoints, integraciones o importación de datos externos.

## Principios

- Tratá todo dato externo como no confiable: body HTTP, headers, JSON pegado por el usuario/IA, archivos subidos, query params, `localStorage` y respuestas de terceros.
- Nunca confíes en validaciones de UI para autorización. El servidor y las políticas RLS de Supabase son la única barrera real.
- Si un dato se muestra como texto en React, se escapa solo. Si se arma HTML (correos, plantillas), escapalo explícitamente.
- No devuelvas detalles internos (stack traces, códigos SMTP, nombres de variables de entorno, mensajes de base de datos) al cliente en producción.
- Aplicá cambios mínimos y compatibles: no alteres estilos ni funcionalidades para “arreglar” seguridad.

## 1. Variables de entorno y secretos

Revisar:

- `.gitignore`: debe ignorar `.env`, `.env.*`, `*.local`, `node_modules/`, `dist/`.
- Archivos `.env*` versionados: `git ls-files | grep -i env`. Ningún `.env` real debe estar en Git.
- En Vite, **toda** variable `VITE_*` termina en el bundle público. Solo pueden ir ahí valores públicos: URL del proyecto Supabase, anon key, claves públicas de mapas/analytics.
- Secretos de servidor (`SUPABASE_SERVICE_ROLE_KEY`, `SMTP_PASS`, `WEBHOOK_SECRET`, claves privadas de IA) deben leerse solo en `api/` con `process.env.NOMBRE` y nunca llevar prefijo `VITE_`.
- Buscar claves hardcodeadas en `src/`, `api/`, `scripts/`, `public/` e historial:

```bash
git grep -n -I -E "AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|service_role|-----BEGIN (RSA |OPENSSH )?PRIVATE KEY|SMTP_PASS\\s*=|WEBHOOK_SECRET\\s*="
git log -p --all -S "service_role" --oneline
git log -p --all -S "SMTP_PASS" --oneline
```

- Si un secreto ya quedó en el historial: no alcanza con borrar el archivo. Hay que rotar la credencial y avisar al usuario. Nunca reescribas el historial sin confirmación explícita.

## 2. Endpoints serverless (`api/`)

Checklist por endpoint:

- **Método HTTP**: rechazar todo lo que no sea el método esperado (`405` + header `Allow`).
- **Autenticación**: validar token de Supabase con `createClient(url, anonKey, { auth: { persistSession: false } }).auth.getUser(token)`; no decodificar el JWT a mano. Si hay webhook con secreto, comparar contra `process.env.WEBHOOK_SECRET` y no aceptar secretos vacíos.
- **Autorización**: el `email`/`user.id` debe salir del usuario verificado, no del body. El body solo se usa en el flujo autenticado por secreto de confianza.
- **Validación de entrada**: tipo, longitud máxima y formato (email `^[^\s@]+@[^\s@]+\.[^\s@]+$` y ≤ 254 caracteres; nombres ≤ 80; notas ≤ 500; IDs ≤ 100). Truncar antes de usar.
- **Sanitización de HTML**: escapar `& < > " '` de cualquier valor dinámico interpolado en HTML de correo o plantillas. Para texto plano, quitar saltos/controles y truncar.
- **Errores**: `console.error` con todo el detalle en servidor; al cliente solo un mensaje genérico (`{ error: 'No se pudo enviar el correo' }`). No devolver `error.stack`, `error.response`, `command`, `code` SMTP ni listas de variables faltantes.
- **Respuestas**: no reflejar tokens ni datos de configuración. Evitar logs con secretos o tokens completos.
- **Consistencia de módulos**: con `"type": "module"` usar `export default async function handler(req, res)`.

## 3. Supabase en el frontend

- El cliente de Supabase usa la anon key: **toda** operación sensible depende de RLS. Revisar que cada tabla (`user_data`, `app_events`, etc.) tenga RLS habilitado y políticas por `auth.uid()`.
- Nunca usar `service_role` en `src/`. Si aparece `VITE_SUPABASE_SERVICE_ROLE_KEY`, es una fuga crítica.
- Roles admin (por email o metadata) solo son cosméticos en el frontend. Cualquier operación de admin debe validarse en RLS o en una función serverless; ocultar un botón no protege nada.
- Revisar `.from(...).select/insert/update/delete`, `.rpc(...)` y buckets de Storage: que no permitan leer/escribir datos de otros usuarios.
- `updateUser({ data })` solo para preferencias del propio usuario; no usar metadata para autorización.

## 4. Datos externos y XSS

- Buscar `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function`, `document.write`. Si existen, exigir sanitización previa con una librería o eliminar el HTML crudo.
- JSON importado (backup o pegado desde IA): limitar tamaño (p. ej. 50.000 caracteres), validar estructura, limitar cantidades (días, ejercicios), truncar strings y clampear números antes de guardar.
- `localStorage`/`sessionStorage`: parsear dentro de `try/catch`, validar con el mismo normalizador del estado y nunca confiar en tipos.
- Parámetros de URL: no interpolarlos en HTML ni en consultas; validar contra listas permitidas.
- Enlaces externos: `target="_blank"` siempre con `rel="noopener noreferrer"`.
- Archivos subidos: validar extensión/MIME y tamaño antes de leer.

## 5. Cabeceras HTTP en Vercel

`vercel.json` debe incluir (sin rewrites que intercepten `/api/*`):

```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
        { "key": "Permissions-Policy", "value": "camera=(), microphone=(), geolocation=()" }
      ]
    }
  ]
}
```

Si ya existe un rewrite catch-all para SPA, excluir `/api/` (`/((?!api/).*)`). No agregar `rewrites` nuevos si no son necesarios.

## Flujo de trabajo

1. Inventariar archivos: `api/`, `src/lib/`, `src/state/`, `package.json`, `.gitignore`, `.env*`, `vercel.json`.
2. Escanear secretos y `dangerouslySetInnerHTML` con los comandos de arriba.
3. Revisar endpoints y consultas Supabase contra el checklist.
4. Aplicar correcciones mínimas y consistentes con el estilo del proyecto.
5. Verificar con `npm run build`.
6. Reportar: hallazgos (crítico/alto/medio/bajo), cambios aplicados, pendientes que requieren acción del usuario (rotar claves, políticas RLS, configuración en Vercel) y resultado del build.

## Reglas

- No imprimas valores de secretos en la respuesta; solo nombres de variables y archivo/línea.
- No modifiques el historial de Git ni borres ramas sin confirmación.
- No agregues dependencias nuevas si una validación simple alcanza.
- No cambies estilos ni flujos de UI para resolver un problema de seguridad.
