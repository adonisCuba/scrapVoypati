# Expo Price Monitor

Aplicación de React Native con Expo que monitorea precios de productos cada 5 minutos y envía notificaciones cuando detecta productos con precio especial ($1).

## Características

- ✅ Verifica precios automáticamente cada 5 minutos
- ✅ **Funciona en segundo plano** (incluso cuando la app está minimizada)
- ✅ **Modo Servicio Continuo** (Android) - Chequeos exactos cada 5 minutos
- ✅ Notificaciones locales cuando encuentra productos a $1
- ✅ Lista visual de productos con resaltado de ofertas
- ✅ Actualización manual mediante pull-to-refresh
- ✅ Compatible con iOS, Android y Web

## Endpoint API

```
https://voypati.com/api/proxy?target=products&page=8&page_size=24&isPresale=false
```

## Requisitos previos

- Node.js (v14 o superior)
- npm o yarn
- Expo CLI (opcional, pero recomendado): `npm install -g expo-cli`
- Para iOS: macOS con Xcode instalado
- Para Android: Android Studio con emulador configurado

## Instalación

1. Instala las dependencias:
```bash
npm install
```

2. Inicia el proyecto:
```bash
npm start
```

## Ejecución

### En dispositivo físico (Recomendado para notificaciones)

1. Instala Expo Go en tu dispositivo:
   - [iOS - App Store](https://apps.apple.com/app/expo-go/id982107779)
   - [Android - Play Store](https://play.google.com/store/apps/details?id=host.exp.exponent)

2. Ejecuta `npm start` y escanea el código QR con:
   - iOS: Aplicación Cámara
   - Android: Aplicación Expo Go

### En simulador/emulador

```bash
# iOS (requiere macOS y Xcode)
npm run ios

# Android (requiere Android Studio)
npm run android

# Web (navegador)
npm run web
```

## Cómo funciona

1. **Verificación automática**: La app hace una petición al endpoint cada 5 minutos
2. **Detección de precios**: Analiza el campo `price` o `precio` de cada producto
3. **Notificaciones**: Cuando detecta un producto con precio = 1:
   - Envía una notificación local
   - Muestra una alerta en pantalla (iOS/Android)
   - Resalta el producto en la lista con borde naranja
4. **Actualización manual**: Desliza hacia abajo en la lista para refrescar

## Permisos

La aplicación solicita permisos para:
- **Notificaciones**: Para alertar sobre precios especiales
- **Vibración** (Android): Para notificaciones más notables

## Estructura del proyecto

```
expo-price-monitor/
├── App.js                 # Componente principal con lógica de monitoreo
├── app.json               # Configuración de Expo
├── package.json           # Dependencias
├── babel.config.js        # Configuración de Babel
└── assets/                # Recursos (iconos, imágenes)
```

## Dependencias principales

- **expo**: Framework para React Native
- **expo-notifications**: Sistema de notificaciones
- **expo-task-manager**: Gestión de tareas en segundo plano
- **expo-background-fetch**: Ejecución de tareas en background
- **expo-device**: Detección de tipo de dispositivo
- **expo-constants**: Constantes de la app
- **react-native**: Framework de UI

## Funcionamiento en segundo plano

La app ofrece **dos modos** de operación:

### 1. Modo Background Fetch (Predeterminado)

Usa `BackgroundFetch` para verificar precios cuando la app está minimizada:

**iOS:**
- Intervalo mínimo: 15 minutos (limitación del sistema)
- iOS decide cuándo ejecutar basándose en patrones de uso
- Requiere que la app haya sido abierta al menos una vez

**Android:**
- Intervalo mínimo: 15 minutos (configurado a 5 min pero Android ajusta)
- Más consistente que iOS
- Puede requerir desactivar optimizaciones de batería

**Web:**
- No soporta tareas en segundo plano
- Solo funciona mientras la pestaña está abierta

### 2. Modo Servicio Continuo (Solo Android) ⚡

Actívalo con el switch **"Servicio Continuo"** en la app:

**Ventajas:**
- ✅ Chequeos **exactos cada 5 minutos**
- ✅ No depende de restricciones del sistema
- ✅ Notificación persistente que muestra el estado del servicio
- ✅ Funciona incluso con optimizaciones de batería activas

**Desventajas:**
- ⚠️ Mayor consumo de batería
- ⚠️ Requiere que la app permanezca "activa" en segundo plano
- ⚠️ Muestra notificación permanente (requerido por Android)

**¿Cuándo usar cada modo?**
- **Background Fetch**: Para monitoreo general con bajo consumo de batería
- **Servicio Continuo**: Cuando necesitas chequeos precisos cada 5 minutos

## Solución de problemas

### Las notificaciones no funcionan

- **Dispositivo físico**: Asegúrate de haber dado permisos de notificación
- **Simulador iOS**: Las notificaciones push no funcionan en simulador, solo locales
- **Emulador Android**: Configura Google Play Services

### Background fetch no funciona

- **iOS**: Abre la app y déjala correr unos minutos. iOS aprende tus patrones de uso
- **Android**: Ve a Configuración > Apps > Expo Price Monitor > Batería > "Sin restricciones"
- **Verificar estado**: Revisa la consola para ver si se registró correctamente la tarea

### Error al conectar con la API

- Verifica tu conexión a internet
- Comprueba que el endpoint esté accesible
- Revisa la consola para errores específicos

### El intervalo de 5 minutos no funciona en segundo plano

- **iOS**: Requiere configuración adicional de background tasks
- **Android**: Requiere permisos de ejecución en segundo plano
- **Solución**: Mantén la app en primer plano para funcionamiento óptimo

## Personalización

### Cambiar el intervalo de verificación

En `App.js`, modifica la constante:
```javascript
const CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutos
```

### Cambiar el precio objetivo

Modifica la condición en la función `checkPrices()`:
```javascript
const cheapProducts = productsList.filter(product => {
  const price = parseFloat(product.price || product.precio || 0);
  return price === 1; // Cambia este valor
});
```

## Desarrollo

Para desarrollo continuo:
```bash
npm start
```

Esto abrirá Expo DevTools en tu navegador donde podrás:
- Ver logs en tiempo real
- Cambiar entre modo desarrollo/producción
- Abrir en diferentes plataformas

## Build para producción

Para crear un APK/IPA:
```bash
# Configurar EAS (Expo Application Services)
npm install -g eas-cli
eas login
eas build:configure

# Build Android
eas build --platform android

# Build iOS
eas build --platform ios
```

## Licencia

Este proyecto es de código abierto y está disponible bajo la licencia MIT.
