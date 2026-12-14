# 🎅 Llamada de Papá Noel (Videollamada IA en vivo)

Aplicación web instalable (PWA) para celulares Android que simula una videollamada entrante estilo WhatsApp de Papá Noel, impulsada por **Gemini Live API** en tiempo real.

## ✨ Funcionalidades
- **Modo Papá (Panel secreto):** Configuración de API Key de Google AI Studio (guardada localmente en el dispositivo), modelo, voz, datos personalizados y temporizador sorpresa.
- **Modo Espera Secreto:** Cuenta regresiva con opción de pantalla en negro para apoyar el celular en la mesa.
- **Llamada entrante estilo WhatsApp:** Tono navideño sintetizado, vibración en Android y botones clásicos de atender/rechazar.
- **Videollamada en vivo con IA:** Audio bidireccional en tiempo real con Gemini Live API, retrato animado de Papá Noel sincronizado al volumen de su voz, cámara frontal (PiP), nieve cayendo y **Lista Oficial de los Chicos Buenos**.
- **Certificado Oficial del Polo Norte:** Diploma personalizado al finalizar la llamada con foto recuerdo y cuenta regresiva para Navidad.

## 🚀 Desarrollo local
```bash
npm install
npm run dev
```

## 📦 Build de producción
```bash
npm run build
```

> **Nota para móviles:** Para habilitar micrófono y cámara en Android, la app debe servirse por **HTTPS** (por ejemplo desplegada en Vercel o Netlify) o en `localhost`.
