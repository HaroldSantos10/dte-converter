# DTE Converter — JSON → Cotización Word

Convierte automáticamente el JSON del DTE (Ministerio de Hacienda El Salvador)
a una cotización en formato Word (.docx) con tu plantilla personalizada.

---

## ⚡ Paso a paso para correrlo y publicarlo

### 1. Pre-requisitos
- Node.js instalado (v18 o superior) → https://nodejs.org
- Cuenta gratuita en GitHub → https://github.com
- Cuenta gratuita en Vercel → https://vercel.com

---

### 2. Instalar dependencias (solo la primera vez)

Abre una terminal, entra a la carpeta del proyecto y ejecuta:

```bash
npm install
```

---

### 3. Probarlo localmente

```bash
npm run dev
```

Abre tu navegador en → **http://localhost:5173**

Prueba subiendo el archivo JSON del DTE. Deberías ver la previsualización
de los datos y poder descargar el Word.

---

### 4. Publicar en Vercel (gratis, para siempre)

#### Opción A — Desde la terminal (más rápido)

```bash
# Instalar Vercel CLI
npm install -g vercel

# Publicar (te va a pedir login la primera vez)
vercel

# Para actualizaciones futuras:
vercel --prod
```

#### Opción B — Desde GitHub (recomendado, se actualiza solo)

1. Crea un repositorio nuevo en GitHub (puede ser privado)
2. Sube el código:
   ```bash
   git init
   git add .
   git commit -m "primer commit"
   git remote add origin https://github.com/TU_USUARIO/dte-converter.git
   git push -u origin main
   ```
3. Ve a https://vercel.com → "Add New Project"
4. Selecciona tu repositorio de GitHub
5. Vercel detecta Vite automáticamente → haz clic en **Deploy**
6. En ~1 minuto tienes tu URL pública (ej: `dte-converter.vercel.app`)

Cada vez que hagas `git push`, Vercel redeploya automáticamente. ✅

---

### 5. Estructura del proyecto

```
dte-converter/
├── src/
│   ├── App.jsx          ← UI principal (React)
│   ├── generateDocx.js  ← Lógica de generación del Word
│   ├── main.jsx         ← Entry point
│   └── index.css        ← Estilos globales
├── index.html
├── package.json
├── vite.config.js
└── vercel.json
```

---

### 6. Personalizar la plantilla

Para ajustar el formato del Word generado, edita `src/generateDocx.js`:

- **`UNIT_MAP`** → unidades de medida según código DTE
- **`parseObservaciones()`** → cómo extrae polígono/casa de las observaciones
- **`fmtDate()`** → formato de fecha
- Columnas, fuentes y colores → directamente en las funciones `makeCell`, `makeHeaderCell`

---

### 7. Notas importantes

- **100% local**: el JSON nunca sale del navegador del usuario, cero backend
- **Gratis en Vercel**: el plan Hobby cubre perfectamente este uso
- **Cualquier DTE válido**: funciona con cualquier factura del sistema MH,
  no solo construcción, siempre que tenga `cuerpoDocumento`

---

## Soporte

Si los ítems no se mapean bien (unidades raras, observaciones con otro formato),
revisa `UNIT_MAP` y `parseObservaciones()` en `generateDocx.js`.
