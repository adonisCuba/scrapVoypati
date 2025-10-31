import { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  Platform,
  Alert,
  FlatList,
  RefreshControl,
  Switch,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import Constants from "expo-constants";
import * as BackgroundFetch from "expo-background-fetch";
import * as TaskManager from "expo-task-manager";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

const BACKGROUND_FETCH_TASK = "background-price-check";
const FOREGROUND_NOTIFICATION_ID = "price-monitor-foreground";

// Configuración de notificaciones
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

const API_ENDPOINT =
  "https://voypati.com/api/proxy?target=products&page=1&page_size=200&isPresale=false";
const CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutos en milisegundos

// Definir tarea en segundo plano
TaskManager.defineTask(BACKGROUND_FETCH_TASK, async () => {
  try {
    console.log("[Background] Verificando precios...");

    const response = await fetch(API_ENDPOINT);
    if (!response.ok) {
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }

    const data = await response.json();
    const productsList = data?.results || [];

    // Verificar si algún producto tiene precio = 1
    const cheapProducts = productsList.filter((product) => {
      const variants = product.variants.filter(
        (variant) => parseFloat(variant.price) === 1
      );
      return variants.length > 0;
    });

    if (cheapProducts.length > 0) {
      for (const product of cheapProducts) {
        const productName = product.name || "Producto";

        await Notifications.scheduleNotificationAsync({
          content: {
            title: "¡Precio Especial! 🎉",
            body: `${productName} ahora está a $1`,
            data: { product },
            sound: true,
          },
          trigger: null,
        });
      }
    }

    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch (error) {
    console.error("[Background] Error:", error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

export default function App() {
  const [products, setProducts] = useState([]);
  const [lastCheck, setLastCheck] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isForegroundMode, setIsForegroundMode] = useState(false);
  const notificationListener = useRef();
  const responseListener = useRef();
  const foregroundInterval = useRef(null);

  useEffect(() => {
    registerForPushNotificationsAsync();
    registerBackgroundFetchAsync();

    // Listeners para notificaciones
    notificationListener.current =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log("Notificación recibida:", notification);
      });

    responseListener.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        console.log("Respuesta a notificación:", response);
      });

    // Primera verificación
    checkPrices();

    // Configurar verificación periódica (cuando la app está activa)
    const interval = setInterval(() => {
      checkPrices();
    }, CHECK_INTERVAL);

    return () => {
      clearInterval(interval);
      stopForegroundService(); // Limpiar servicio foreground
      Notifications.removeNotificationSubscription(
        notificationListener.current
      );
      Notifications.removeNotificationSubscription(responseListener.current);
    };
  }, []);

  // Registrar tarea en segundo plano
  async function registerBackgroundFetchAsync() {
    try {
      const status = await BackgroundFetch.getStatusAsync();

      switch (status) {
        case BackgroundFetch.BackgroundFetchStatus.Restricted:
          console.log("Background fetch restringido");
          break;
        case BackgroundFetch.BackgroundFetchStatus.Denied:
          console.log("Background fetch denegado");
          break;
        default:
          console.log("Registrando tarea en segundo plano...");

          // Primero, deregistrar si existe
          await BackgroundFetch.unregisterTaskAsync(
            BACKGROUND_FETCH_TASK
          ).catch(() => {});

          // Registrar nueva tarea
          await BackgroundFetch.registerTaskAsync(BACKGROUND_FETCH_TASK, {
            minimumInterval: 5 * 60, // 5 minutos en segundos
            stopOnTerminate: false,
            startOnBoot: true,
          });

          console.log("Tarea en segundo plano registrada exitosamente");
          break;
      }
    } catch (error) {
      console.error("Error al registrar tarea en segundo plano:", error);
    }
  }

  // Activar modo foreground (solo Android)
  async function startForegroundService() {
    if (Platform.OS !== "android") {
      Alert.alert(
        "No disponible",
        "El servicio foreground solo está disponible en Android"
      );
      return;
    }

    try {
      // Mantener la app despierta
      await activateKeepAwakeAsync();

      // Mostrar notificación persistente
      await Notifications.setNotificationChannelAsync("foreground-service", {
        name: "Servicio de Monitoreo",
        importance: Notifications.AndroidImportance.LOW,
        sound: false,
        vibrationPattern: null,
        enableVibrate: false,
      });

      await Notifications.scheduleNotificationAsync({
        identifier: FOREGROUND_NOTIFICATION_ID,
        content: {
          title: "Monitor de Precios Activo",
          body: "Verificando precios cada 5 minutos",
          sticky: true,
          priority: Notifications.AndroidNotificationPriority.LOW,
          categoryIdentifier: "foreground-service",
        },
        trigger: null,
      });

      // Iniciar verificaciones frecuentes
      foregroundInterval.current = setInterval(() => {
        checkPrices();
      }, CHECK_INTERVAL);

      setIsForegroundMode(true);
      console.log("Servicio foreground iniciado");
    } catch (error) {
      console.error("Error al iniciar servicio foreground:", error);
      Alert.alert("Error", "No se pudo iniciar el servicio foreground");
    }
  }

  // Desactivar modo foreground
  async function stopForegroundService() {
    try {
      // Desactivar keep awake
      deactivateKeepAwake();

      // Eliminar notificación persistente
      await Notifications.dismissNotificationAsync(FOREGROUND_NOTIFICATION_ID);

      // Detener intervalo
      if (foregroundInterval.current) {
        clearInterval(foregroundInterval.current);
        foregroundInterval.current = null;
      }

      setIsForegroundMode(false);
      console.log("Servicio foreground detenido");
    } catch (error) {
      console.error("Error al detener servicio foreground:", error);
    }
  }

  // Toggle del servicio foreground
  const toggleForegroundService = async (value) => {
    if (value) {
      await startForegroundService();
    } else {
      await stopForegroundService();
    }
  };

  // Registrar para notificaciones push
  async function registerForPushNotificationsAsync() {
    let token;

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== "granted") {
        Alert.alert(
          "Error",
          "No se pudieron obtener permisos para notificaciones."
        );
        return;
      }

      try {
        const projectId =
          Constants?.expoConfig?.extra?.eas?.projectId ??
          Constants?.easConfig?.projectId;
        if (!projectId) {
          token = (await Notifications.getExpoPushTokenAsync()).data;
        } else {
          token = (await Notifications.getExpoPushTokenAsync({ projectId }))
            .data;
        }
        console.log("Push token:", token);
      } catch (e) {
        token = `${e}`;
      }
    } else {
      console.log("Debe usar un dispositivo físico para notificaciones push");
    }

    return token;
  }

  // Verificar precios de productos
  async function checkPrices() {
    try {
      setError(null);
      console.log("Verificando precios...");

      const response = await fetch(API_ENDPOINT);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      const productsList = data?.results || [];

      setProducts(productsList);
      setLastCheck(new Date());

      // Verificar si algún producto tiene precio = 1
      const cheapProducts = productsList.filter((product) => {
        const variants = product.variants.filter(
          (variant) => parseFloat(variant.price) === 1
        );
        return variants.length > 0;
      });

      if (cheapProducts.length > 0) {
        cheapProducts.forEach((product) => {
          sendNotification(product);

          // También mostrar alerta en iOS/Android
          if (Platform.OS !== "web") {
            Alert.alert(
              "¡Precio Especial! 🎉",
              `${product.name || product.nombre || "Producto"} ahora está a $1`,
              [{ text: "OK" }]
            );
          }
        });
      }
    } catch (error) {
      console.error("Error al verificar precios:", error);
      setError(error.message);
    }
  }

  // Enviar notificación local
  async function sendNotification(product) {
    const productName =
      product.name || product.nombre || product.title || "Producto";

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "¡Precio Especial! 🎉",
        body: `${productName} ahora está a $1`,
        data: { product },
        sound: true,
      },
      trigger: null, // Enviar inmediatamente
    });
  }

  // Refrescar manualmente
  const onRefresh = async () => {
    setIsRefreshing(true);
    await checkPrices();
    setIsRefreshing(false);
  };

  // Renderizar item de producto
  const renderProduct = ({ item }) => {
    const variants = item.variants.filter(
      (variant) => parseFloat(variant.price) === 1
    );
    const name = item.name || "Sin nombre";
    const isSpecialPrice = variants.length > 1;

    return (
      <View
        style={[styles.productCard, isSpecialPrice && styles.specialPriceCard]}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            borderBottomWidth: 1,
            borderBottomColor: "#a7a7a7ff",
            paddingBottom: 5,
          }}
        >
          <Text style={styles.productName}>{name}</Text>
          {isSpecialPrice && <Text style={styles.specialBadge}>¡OFERTA!</Text>}
        </View>

        {item.variants.map((variant) => (
          <View
            key={variant.id}
            style={{
              marginTop: 5,
              width: "100%",
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text style={{ maxWidth: "80%" }}>{variant.name}</Text>
            <Text>{variant.price}</Text>
          </View>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="auto" />

      <View style={styles.header}>
        <Text style={styles.title}>Monitor precio Voypati</Text>
        {lastCheck && (
          <Text style={styles.lastCheck}>
            Última verificación: {lastCheck.toLocaleTimeString()}
          </Text>
        )}
        {error && <Text style={styles.error}>Error: {error}</Text>}

        {Platform.OS === "android" && (
          <View style={styles.foregroundToggle}>
            <View style={styles.toggleLabel}>
              <Text style={styles.toggleText}>Servicio Continuo</Text>
              <Text style={styles.toggleSubtext}>
                Chequeo cada 5 min (mantiene app activa)
              </Text>
            </View>
            <Switch
              value={isForegroundMode}
              onValueChange={toggleForegroundService}
              trackColor={{ false: "#767577", true: "#81b0ff" }}
              thumbColor={isForegroundMode ? "#2196F3" : "#f4f3f4"}
            />
          </View>
        )}
      </View>

      <FlatList
        data={products}
        renderItem={renderProduct}
        keyExtractor={(item, index) => item.id?.toString() || index.toString()}
        contentContainerStyle={styles.listContainer}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {error ? "Error al cargar productos" : "Cargando productos..."}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
    paddingTop: Platform.OS === "android" ? 40 : 0,
  },
  header: {
    padding: 20,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
  },
  lastCheck: {
    fontSize: 12,
    color: "#666",
    marginTop: 5,
  },
  error: {
    fontSize: 12,
    color: "#d32f2f",
    marginTop: 5,
  },
  foregroundToggle: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 15,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  toggleLabel: {
    flex: 1,
  },
  toggleText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#333",
  },
  toggleSubtext: {
    fontSize: 11,
    color: "#999",
    marginTop: 2,
  },
  listContainer: {
    padding: 10,
  },
  productCard: {
    backgroundColor: "#fff",
    padding: 15,
    marginVertical: 5,
    borderRadius: 8,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  specialPriceCard: {
    backgroundColor: "#fff3e0",
    borderWidth: 2,
    borderColor: "#ff9800",
  },
  productName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    flex: 1,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#666",
    marginLeft: 10,
  },
  specialPrice: {
    color: "#f44336",
    fontSize: 20,
  },
  specialBadge: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#ff9800",
    marginLeft: 10,
  },
  emptyText: {
    textAlign: "center",
    marginTop: 50,
    fontSize: 16,
    color: "#999",
  },
});
