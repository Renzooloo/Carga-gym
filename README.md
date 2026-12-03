# CARGA · bitácora de hierro

PWA mobile-first para planificar y registrar entrenamientos de gym. Funciona sin backend ni base de datos: todo vive en el navegador y se guarda automáticamente.

- Plan semilla de **4 semanas × 3 días**: pecho/tríceps, espalda/bíceps y piernas/hombros.
- Pantalla **Hoy** con posición del plan, próximo día y acceso a la sesión.
- Entrenamiento activo con cronómetro, orden libre, saltar/retomar, notas y pesos editables en pasos de 0,5 kg.
- Editor de plan: títulos de días, alta, edición, borrado y reordenamiento de ejercicios.
- Exportación e importación de respaldo JSON, historial de sesiones e instalación como app.

## Requisitos

- Node.js 20.19+ (recomendado 22 o superior) y npm.

## Puesta en marcha

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173`.

## Compilar y previsualizar

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

El build de producción queda en `dist/`. Para probar la PWA (service worker, instalación y modo offline) usá el preview o cualquier servidor sobre `localhost`/HTTPS; abrir el `index.html` directamente no alcanza.

## Iconos

Los iconos PWA se generan desde `public/plate.svg`:

```bash
npm run icons
```

## Datos y respaldos

- La app guarda su estado en `localStorage` bajo la clave `carga:state:v1`.
- **Respaldo → Exportar respaldo (JSON)** descarga un archivo con plan, pesos, cursor, sesión activa e historial.
- **Importar respaldo (JSON)** reemplaza todo el estado y descarta la sesión activa. Los archivos inválidos se rechazan con un mensaje.
- **Plan → Reiniciar plan** restaura el plan semilla, borra los pesos ajustados y conserva el historial.
- Si el estado guardado está dañado, la app arranca con una rutina de ejemplo y conserva una copia del original bajo `carga:corrupt:v1:*`.

## PWA

`vite-plugin-pwa` genera el manifest y precarga los assets (incluidas las fuentes) para que la app abra sin conexión. Las actualizaciones usan el modo *prompt*: cuando hay una versión nueva aparece un aviso para recargar.

## Estructura

```
src/
  components/   piezas de UI (hojas, rueda de peso, anillo, editor)
  data/         plan semilla y ejercicios
  lib/          esquema, almacenamiento, respaldo, formato
  screens/      Hoy, Plan, Respaldo y Entrenamiento
  state/        reducer y proveedor de estado
  styles/       tokens, base y estilos de pantallas/componentes
public/         iconos, favicon y robots.txt
scripts/        generación de iconos
```
