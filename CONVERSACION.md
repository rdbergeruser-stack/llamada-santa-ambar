# 📝 Historial de Conversación y Decisiones — Llamada de Papá Noel (Ámbar)

Fecha: 14 de diciembre de 2026

---

## 1. Idea inicial
Crear una app para el celular que simule una **videollamada de Papá Noel (Santa Claus)** para **Ámbar (7 años)**, con el mayor realismo y magia posible.

### Ideas principales acordadas
1. **Pantalla de llamada entrante realista** (estilo WhatsApp Videollamada) con temporizador secreto ("Modo Papá") para dejar el celular en la mesa y que suene solo.
2. **Nivel 3 — IA conversacional en tiempo real:** Papá Noel escucha y responde en vivo con voz cálida en español rioplatense, sabiendo datos reales de Ámbar.
3. **Detalles mágicos:**
   - Cámara frontal real en miniatura (Picture-in-Picture) para que Ámbar se vea en la llamada.
   - Retrato animado de Papá Noel sincronizado al volumen de su voz en tiempo real.
   - Efecto de nieve cayendo en vivo.
   - **Lista Oficial de los Chicos Buenos** con el nombre **Ámbar** y estrella dorada (se activa con el botón ⭐ durante la llamada y además le avisa a Santa para que lo celebre).
   - **Certificado Oficial del Polo Norte** al cortar la llamada, con foto recuerdo (selfie de Ámbar junto a Santa) y cuenta regresiva para Navidad.

---

## 2. Decisiones técnicas tomadas
- **Motor de IA en vivo:** Gemini Live API (WebSocket `BidiGenerateContent` con audio nativo bidireccional).
- **Visual de Papá Noel:** Dos retratos alineados generados con IA (`public/images/santa-idle.jpg` y `public/images/santa-talking.jpg`) que se mezclan en tiempo real según el volumen (RMS) de la voz de Santa, más animación suave de respiración/movimiento.
- **Estilo de llamada entrante:** WhatsApp Videollamada (con tono navideño sintetizado vía Web Audio API y vibración).
- **Dispositivo objetivo:** Android (PWA instalable desde Chrome: *⋮ → Agregar a la pantalla principal*).

---

## 3. Qué se construyó en el proyecto
- `src/components/SetupScreen.tsx` — **Modo Papá (Secreto):** API Key de Google AI Studio (guardada en `localStorage`), selector de modelo/voz, datos de Ámbar, temporizador sorpresa (`Ahora`, `10s`, `20s`, `30s`, `60s`) y nieve on/off.
- `src/components/CountdownScreen.tsx` — **Modo Espera Secreto:** cuenta regresiva con opción de pantalla totalmente negra para apoyar el celular en la mesa.
- `src/components/IncomingCallScreen.tsx` — **Llamada entrante estilo WhatsApp.**
- `src/components/VideoCallScreen.tsx` — **Videollamada en vivo:** conexión Gemini Live API, retrato animado, cámara frontal PiP, foto recuerdo, nieve y botón ⭐ de la Lista de Chicos Buenos.
- `src/components/CertificateScreen.tsx` — **Certificado Oficial del Polo Norte** + Radar del Trineo (días hasta Navidad).
- `src/services/geminiLive.ts` — Cliente WebSocket de Gemini Live API (captura de micrófono a 16kHz PCM + reproducción sin cortes a 24kHz PCM + análisis de volumen para sincronizar la boca).
- `src/services/ringtone.ts` — Tono de llamada estilo WhatsApp navideño y sonidos mágicos sintetizados.
- `public/manifest.json` y `public/sw.js` — Configuración PWA para Android.

---

## 4. Notas sobre Expo Go vs. Web PWA
- Al consultar si se podía abrir con **Expo Go**, se evaluó que esta app es una **PWA web (React + Vite)** y que **Expo Go** no incluye streaming de audio PCM nativo en crudo para Gemini Live API.
- Por eso se eligió **abrirla directo en Chrome de Android por HTTPS** (vía túnel o deploy en Vercel/Netlify), donde funcionan al 100% el micrófono, la cámara frontal, Gemini Live API y el modo pantalla completa.

---

## 5. Problema y solución para crear la API Key de Google AI Studio
Al intentar crear la clave en https://aistudio.google.com/apikey apareció:
> *"Failed to create project. Your account may have reached its Google Cloud project limit, or project creation isn't currently available. Import an existing project, or try again later."*

### Cómo resolverlo:
1. **Opción 1 (más rápida):** En https://aistudio.google.com/apikey, tocar **Create API key** y elegir **Import project** seleccionando un proyecto existente de tu cuenta.
2. **Opción 2:** Crear primero un proyecto en https://console.cloud.google.com/projectcreate (ej. `llamada-santa`), volver a AI Studio, recargar la página y crear la API key dentro de ese proyecto.
3. Si alcanzaste el límite de proyectos, borrar uno viejo en https://console.cloud.google.com/cloud-resource-manager o usar otro `@gmail.com` personal.

---

## 6. Cómo seguir en la PC de tu casa
1. Clonar el repositorio:
   ```bash
   git clone https://github.com/rdbergeruser-stack/llamada-santa-ambar.git
   cd llamada-santa-ambar
   npm install
   ```
2. Probar local en la PC:
   ```bash
   npm run dev
   ```
   (Se abre en `http://localhost:5173`).
3. **Publicarla gratis con HTTPS permanente para usarla en el Android:**
   - Entrar a https://vercel.com/new con tu cuenta de GitHub e importar `llamada-santa-ambar`.
   - Abrir el link `https://...vercel.app` desde Chrome en el Android.
   - Tocar **⋮ → Agregar a la pantalla principal** para instalarla como app.
