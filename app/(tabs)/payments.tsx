import { Ionicons } from "@expo/vector-icons";
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";
import {
  Alert,
  AppState,
  ScrollView,
  Linking,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  router,
  useFocusEffect,
} from "expo-router";

import LifeBoardNotificationsModule, {
  LifeBoardNotification,
} from "../../modules/lifeboard-notifications/src/LifeboardNotificationsModule";
import AsyncStorage from "@react-native-async-storage/async-storage";

type ParsedPayment = {
  merchant: string;
  amount: number | null;
};

type MobileAccount = {
  id: string;
  name: string;
};

type MobileBudget = {
  id: string;
  name: string;
  linkedAccountId: string | null;
};

type MobileConfigCache = {
  accounts: MobileAccount[];
  budgets: MobileBudget[];
  updatedAt: number;
};

function parsePayment(
  notification: LifeBoardNotification
): ParsedPayment {
  const title = notification.title?.trim() || "";

  const text =
    notification.bigText?.trim() ||
    notification.text?.trim() ||
    "";

  const amountMatch = text.match(
    /(?:€\s*(\d+(?:[.,]\d{1,2})?)|(\d+(?:[.,]\d{1,2})?)\s*(?:€|EUR))/i
  );

  let amount: number | null = null;

  if (amountMatch) {
    const rawAmount = amountMatch[1] || amountMatch[2];

    amount = Number(
      rawAmount.replace(",", ".")
    );
  }

  return {
    merchant: title || "Paiement",
    amount,
  };
}

const OPERATIONS_STORAGE_KEY = "lifeboard_pending_operations";

const LIFEBOARD_SERVER_STORAGE_KEY = "lifeboard_server";

const LIFEBOARD_CONFIG_STORAGE_KEY =
  "lifeboard_mobile_config";

type LifeBoardServer = {
  baseUrl: string;
  name: string;
  version: string;
};

type ServerStatus =
  | "unconfigured"
  | "checking"
  | "online"
  | "offline";

type PendingOperation = {
  id: string;
  type: "expense";
  merchant: string;
  amount: number;
  account: string;
  budget: string | null;
  date: number;
  source: "google_wallet" | "test";
  status: "pending_sync";
};

export default function Payments() {


  const testLifeBoardServer = async (
    baseUrl: string,
    saveIfValid = false
  ) => {
    const normalizedUrl =
      baseUrl.trim().replace(/\/+$/, "");

    if (!normalizedUrl) {
      return false;
    }

    setServerStatus("checking");

    const controller = new AbortController();

    const timeout = setTimeout(() => {
      controller.abort();
    }, 4000);

    try {
      const response = await fetch(
        `${normalizedUrl}/api/mobile/status`,
        {
          method: "GET",
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}`
        );
      }

      const data = await response.json();

      if (
        data.success !== true ||
        data.service !== "lifeboard"
      ) {
        throw new Error(
          "Le serveur ne semble pas être LifeBoard"
        );
      }

      const server: LifeBoardServer = {
        baseUrl: normalizedUrl,
        name: data.name || "LifeBoard",
        version: data.version || "inconnue",
      };

      setLifeBoardServer(server);
      setServerStatus("online");

      await loadMobileConfig(
        normalizedUrl
      );

      if (saveIfValid) {
        await AsyncStorage.setItem(
          LIFEBOARD_SERVER_STORAGE_KEY,
          JSON.stringify(server)
        );
      }

      return true;
    } catch (error) {
      console.log(
        "LifeBoard indisponible :",
        error
      );

      setServerStatus("offline");

      return false;
    } finally {
      clearTimeout(timeout);
    }
  };

  const loadCachedMobileConfig = async () => {
    try {
      const saved =
        await AsyncStorage.getItem(
          LIFEBOARD_CONFIG_STORAGE_KEY
        );

      if (!saved) {
        return;
      }

      const config: MobileConfigCache =
        JSON.parse(saved);

      if (
        !Array.isArray(config.accounts) ||
        !Array.isArray(config.budgets)
      ) {
        return;
      }

      setAccounts(config.accounts);
      setBudgets(config.budgets);

      console.log(
        "Config LifeBoard chargée depuis le cache :",
        config
      );
    } catch (error) {
      console.error(
        "Erreur lecture cache LifeBoard :",
        error
      );
    }
  };

  const loadMobileConfig = async (
    baseUrl: string
  ) => {
    setIsLoadingConfig(true);

    try {
      const normalizedUrl =
        baseUrl.trim().replace(/\/+$/, "");

      const response = await fetch(
        `${normalizedUrl}/api/mobile/config`,
        {
          method: "GET",
        }
      );

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}`
        );
      }

      const data =
        await response.json();

      if (
        data.success !== true ||
        !Array.isArray(data.accounts) ||
        !Array.isArray(data.budgets)
      ) {
        throw new Error(
          "Configuration LifeBoard invalide"
        );
      }

      const config: MobileConfigCache = {
        accounts: data.accounts,
        budgets: data.budgets,
        updatedAt:
          typeof data.updatedAt === "number"
            ? data.updatedAt
            : Date.now(),
      };

      setAccounts(config.accounts);
      setBudgets(config.budgets);

      await AsyncStorage.setItem(
        LIFEBOARD_CONFIG_STORAGE_KEY,
        JSON.stringify(config)
      );

      console.log(
        "Config LifeBoard actualisée :",
        config
      );
    } catch (error) {
      console.log(
        "LifeBoard inaccessible, utilisation de la config en cache :",
        error
      );

      // IMPORTANT :
      // on ne vide surtout pas accounts/budgets.
    } finally {
      setIsLoadingConfig(false);
    }
  };

  const loadLifeBoardServer = async () => {
    try {
      // Les comptes/budgets sont disponibles
      // immédiatement, même hors ligne.
      await loadCachedMobileConfig();

      const saved =
        await AsyncStorage.getItem(
          LIFEBOARD_SERVER_STORAGE_KEY
        );

      if (!saved) {
        setServerStatus("unconfigured");
        return;
      }

      const server: LifeBoardServer =
        JSON.parse(saved);

      setLifeBoardServer(server);

      await testLifeBoardServer(
        server.baseUrl,
        false
      );
    } catch (error) {
      console.error(
        "Erreur chargement serveur LifeBoard :",
        error
      );

      setServerStatus("unconfigured");
    }
  };

  const disconnectLifeBoard = () => {
    Alert.alert(
      "Déconnecter LifeBoard ?",
      "LifeBoard Mobile ne sera plus associé à ce LifeBoard. Les opérations en attente seront conservées.",
      [
        {
          text: "Annuler",
          style: "cancel",
        },
        {
          text: "Déconnecter",
          style: "destructive",
          onPress: async () => {
            try {
              await Promise.all([
                AsyncStorage.removeItem(
                  LIFEBOARD_SERVER_STORAGE_KEY
                ),
                AsyncStorage.removeItem(
                  LIFEBOARD_CONFIG_STORAGE_KEY
                ),
              ]);

              setLifeBoardServer(null);
              setServerStatus("unconfigured");
              setAccounts([]);
              setBudgets([]);
              setShowServerModal(false);
            } catch (error) {
              console.error(
                "Erreur déconnexion LifeBoard :",
                error
              );

              Alert.alert(
                "Erreur",
                "Impossible de déconnecter LifeBoard."
              );
            }
          },
        },
      ]
    );
  };

  const [isSyncing, setIsSyncing] =
    useState(false);

  const syncPendingOperations = () => {
    if (
      !lifeBoardServer ||
      pendingOperations.length === 0
    ) {
      return;
    }

    if (serverStatus !== "online") {
      Alert.alert(
        "LifeBoard hors ligne",
        "Connecte-toi au même réseau que LifeBoard avant de synchroniser."
      );

      return;
    }

    Alert.alert(
      "Synchroniser les opérations ?",
      `${pendingOperations.length} opération${
        pendingOperations.length > 1
          ? "s"
          : ""
      } seront envoyées vers LifeBoard.`,
      [
        {
          text: "Annuler",
          style: "cancel",
        },
        {
          text: "Synchroniser",
          onPress: async () => {
            setIsSyncing(true);

            try {
              const response = await fetch(
                `${lifeBoardServer.baseUrl}/api/mobile/operations`,
                {
                  method: "POST",

                  headers: {
                    "Content-Type":
                      "application/json",
                  },

                  body: JSON.stringify({
                    operations:
                      pendingOperations,
                  }),
                }
              );

              const data =
                await response.json();

              if (
                !response.ok ||
                data.success !== true
              ) {
                throw new Error(
                  data.message ??
                    `HTTP ${response.status}`
                );
              }

              const confirmedIds =
                new Set<string>([
                  ...(data.acceptedIds ?? []),
                  ...(data.duplicateIds ?? []),
                ]);

              const remainingOperations =
                pendingOperations.filter(
                  (operation) =>
                    !confirmedIds.has(
                      operation.id
                    )
                );

              await AsyncStorage.setItem(
                OPERATIONS_STORAGE_KEY,
                JSON.stringify(
                  remainingOperations
                )
              );

              setPendingOperations(
                remainingOperations
              );

              const syncedCount =
                pendingOperations.length -
                remainingOperations.length;

              Alert.alert(
                "Synchronisation terminée",
                `${syncedCount} opération${
                  syncedCount > 1
                    ? "s"
                    : ""
                } envoyée${
                  syncedCount > 1
                    ? "s"
                    : ""
                } à LifeBoard.`
              );
            } catch (error) {
              console.error(
                "Erreur synchronisation :",
                error
              );

              Alert.alert(
                "Synchronisation impossible",
                "Les opérations sont toujours conservées sur le téléphone."
              );
            } finally {
              setIsSyncing(false);
            }
          },
        },
      ]
    );
  };

  const getAccountName = (
    accountId: string
  ) => {
    return (
      accounts.find(
        (account) =>
          account.id === accountId
      )?.name ??
      accountId
    );
  };

  const getBudgetName = (
    budgetId: string | null
  ) => {
    if (!budgetId) {
      return "Sans budget";
    }

    return (
      budgets.find(
        (budget) =>
          budget.id === budgetId
      )?.name ??
      budgetId
    );
  };

  const [
    hasNotificationAccess,
    setHasNotificationAccess,
  ] = useState(false);

  const [pendingOperations, setPendingOperations] = useState<
    PendingOperation[]
  >([]);

  const loadPendingOperations = async () => {
    try {
      const saved = await AsyncStorage.getItem(
        OPERATIONS_STORAGE_KEY
      );

      const operations: PendingOperation[] =
        saved ? JSON.parse(saved) : [];

      setPendingOperations(operations);
    } catch (error) {
      console.error(
        "Erreur chargement opérations en attente :",
        error
      );
    }
  };

  const savePendingOperation = async (
    operation: PendingOperation
  ) => {
    const existing =
      await AsyncStorage.getItem(
        OPERATIONS_STORAGE_KEY
      );

    const operations: PendingOperation[] =
      existing ? JSON.parse(existing) : [];

    const alreadyExists =
      operations.some(
        (item) => item.id === operation.id
      );

    if (alreadyExists) {
      console.log(
        "Opération déjà présente :",
        operation.id
      );

      return false;
    }

    const updatedOperations = [
      operation,
      ...operations,
    ];

    await AsyncStorage.setItem(
      OPERATIONS_STORAGE_KEY,
      JSON.stringify(updatedOperations)
    );

    setPendingOperations(
      updatedOperations
    );

    console.log(
      "Opération ajoutée à la file d'attente :",
      operation
    );

    return true;
  };

  const removeNotification = async (
    notification: LifeBoardNotification
  ) => {
    await LifeBoardNotificationsModule
      .removePendingNotification(
        notification.notificationKey,
        notification.postTime
      );

    setNotifications((current) =>
      current.filter(
        (item) =>
          !(
            item.notificationKey ===
              notification.notificationKey &&
            item.postTime ===
              notification.postTime
          )
      )
    );
  };

  const validatePayment = async () => {
    if (
      !selectedPayment ||
      !selectedAccount
    ) {
      return;
    }

    const payment =
      parsePayment(selectedPayment);

    if (payment.amount === null) {
      Alert.alert(
        "Montant inconnu",
        "Impossible de créer l'opération car aucun montant n'a été détecté."
      );

      return;
    }

    try {
      const operation: PendingOperation = {
        id: `${
          selectedPayment.notificationKey ||
          selectedPayment.packageName
        }-${selectedPayment.postTime}`,

        type: "expense",

        merchant:
          operationDescription.trim() ||
          payment.merchant,

        amount:
          payment.amount,

        account:
          selectedAccount,

        budget:
          selectedBudget,

        date:
          selectedPayment.postTime,

        source:
          selectedPayment.packageName ===
          "com.google.android.apps.walletnfcrel"
            ? "google_wallet"
            : "test",

        status:
          "pending_sync",
      };

      const saved =
        await savePendingOperation(
          operation
        );

      if (!saved) {
        Alert.alert(
          "Opération déjà enregistrée",
          "Ce paiement existe déjà dans les opérations en attente."
        );

        return;
      }

      await removeNotification(
        selectedPayment
      );

      setSelectedPayment(null);
      setSelectedAccount(null);
      setSelectedBudget(null);

      console.log(
        "Opération LifeBoard créée :",
        operation
      );
    } catch (error) {
      console.error(error);

      Alert.alert(
        "Erreur",
        "Impossible d'enregistrer le paiement."
      );
    }
  };

  const ignorePayment = async () => {
    if (!selectedPayment) {
      return;
    }

    try {
      await removeNotification(
        selectedPayment
      );

      setSelectedPayment(null);
      setSelectedAccount(null);
      setSelectedBudget(null);
    } catch (error) {
      Alert.alert(
        "Erreur",
        "Impossible d'ignorer ce paiement."
      );
    }
  };

  const [notifications, setNotifications] = useState<
    LifeBoardNotification[]
  >([]);

  const [selectedPayment, setSelectedPayment] =
    useState<LifeBoardNotification | null>(null);

  const [selectedAccount, setSelectedAccount] =
    useState<string | null>(null);

  const [selectedBudget, setSelectedBudget] =
    useState<string | null>(null);

  const [operationDescription, setOperationDescription] =
    useState("");

  const [editingOperation, setEditingOperation] =
    useState<PendingOperation | null>(null);

  const [serverStatus, setServerStatus] =
    useState<ServerStatus>("unconfigured");

  const [lifeBoardServer, setLifeBoardServer] =
    useState<LifeBoardServer | null>(null);

  const [showServerModal, setShowServerModal] =
    useState(false);

  const [accounts, setAccounts] =
    useState<MobileAccount[]>([]);

  const [budgets, setBudgets] =
    useState<MobileBudget[]>([]);

  const [isLoadingConfig, setIsLoadingConfig] =
    useState(false);

  const [keyboardVisible, setKeyboardVisible] =
    useState(false);

  useEffect(() => {
    const showSubscription =
      Keyboard.addListener(
        "keyboardDidShow",
        () => {
          setKeyboardVisible(true);
        }
      );

    const hideSubscription =
      Keyboard.addListener(
        "keyboardDidHide",
        () => {
          setKeyboardVisible(false);
        }
      );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const openOperationEditor = (
    operation: PendingOperation
  ) => {
    setEditingOperation(operation);

    setSelectedAccount(
      operation.account
    );

    setSelectedBudget(
      operation.budget
    );

    setOperationDescription(
      operation.merchant
    );
  };

  const saveOperationChanges = async () => {
    if (
      !editingOperation ||
      !selectedAccount
    ) {
      return;
    }

    try {
      const updatedOperations =
        pendingOperations.map((operation) =>
          operation.id === editingOperation.id
            ? {
                ...operation,

                merchant:
                  operationDescription.trim() ||
                  operation.merchant,

                account:
                  selectedAccount,

                budget:
                  selectedBudget,
              }
            : operation
        );

      await AsyncStorage.setItem(
        OPERATIONS_STORAGE_KEY,
        JSON.stringify(updatedOperations)
      );

      setPendingOperations(updatedOperations);

      setEditingOperation(null);
      setSelectedAccount(null);
      setSelectedBudget(null);
    } catch (error) {
      console.error(
        "Erreur modification opération :",
        error
      );

      Alert.alert(
        "Erreur",
        "Impossible de modifier l'opération."
      );
    }
  };

  const checkNotificationAccess = async () => {
    try {
      const granted =
        await LifeBoardNotificationsModule
          .isNotificationAccessGranted();

      setHasNotificationAccess(granted);
    } catch (error) {
      console.error(
        "Erreur vérification accès notifications :",
        error
      );

      setHasNotificationAccess(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      checkNotificationAccess();
      loadLifeBoardServer();
    }, [])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState) => {
        if (nextAppState === "active") {
          checkNotificationAccess();
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, []);

  const loadNotifications = async () => {
    try {
      const saved =
        await LifeBoardNotificationsModule.getPendingNotifications();

      setNotifications(saved);
    } catch (error) {
      console.error(
        "Erreur chargement notifications :",
        error
      );
    }
  };

  useEffect(() => {
    loadNotifications();

    loadPendingOperations();

    const subscription =
      LifeBoardNotificationsModule.addListener(
        "onNotificationReceived",
        (notification) => {
          console.log(
            "Notification reçue dans React :",
            notification
          );

          setNotifications((current) => {
            const alreadyExists = current.some(
              (item) =>
                item.notificationKey === notification.notificationKey &&
                item.postTime === notification.postTime
            );

            if (alreadyExists) {
              return current;
            }

            return [
              notification,
              ...current,
            ];
          });
        }
      );

    return () => {
      subscription.remove();
    };
  }, []);

  const openNotificationAccess = async () => {
    try {
      await Linking.sendIntent(
        "android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS"
      );
    } catch (error) {
      Alert.alert(
        "Erreur",
        "Impossible d'ouvrir les paramètres d'accès aux notifications."
      );
    }
  };

  const clearNotifications = () => {
    Alert.alert(
      "Effacer les paiements ?",
      "Tous les paiements détectés seront supprimés de LifeBoard Mobile.",
      [
        {
          text: "Annuler",
          style: "cancel",
        },
        {
          text: "Effacer",
          style: "destructive",
          onPress: async () => {
            try {
              await LifeBoardNotificationsModule.clearPendingNotifications();

              setNotifications([]);
            } catch (error) {
              Alert.alert(
                "Erreur",
                "Impossible d'effacer les paiements."
              );
            }
          },
        },
      ]
    );
  };

  const formatDate = (timestamp: number) => {
    if (!timestamp) {
      return "";
    }

    return new Date(timestamp).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const renderNotification = ({
    item,
  }: {
    item: LifeBoardNotification;
  }) => {
    const isWallet =
      item.packageName ===
      "com.google.android.apps.walletnfcrel";

    const payment = parsePayment(item);

    return (
      <TouchableOpacity
        style={styles.notificationCard}
        activeOpacity={0.8}
        onPress={() => {
          const payment = parsePayment(item);

          setSelectedPayment(item);
          setSelectedAccount(null);
          setSelectedBudget(null);

          setOperationDescription(
            payment.merchant
          );
        }}
      >
        <View style={styles.notificationHeader}>
          <View
            style={[
              styles.notificationIcon,
              isWallet && styles.walletIcon,
            ]}
          >
            <Ionicons
              name={isWallet ? "card" : "notifications"}
              size={22}
              color={isWallet ? "#22c55e" : "#818cf8"}
            />
          </View>

          <View style={styles.notificationContent}>
            <View style={styles.paymentTitleRow}>
              <Text style={styles.notificationTitle}>
                {payment.merchant}
              </Text>

              {payment.amount !== null && (
                <Text style={styles.amount}>
                  {payment.amount.toFixed(2).replace(".", ",")} €
                </Text>
              )}
            </View>

            <Text style={styles.notificationDate}>
              {formatDate(item.postTime)}
            </Text>
          </View>
        </View>

        <Text style={styles.pending}>
          À catégoriser
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={["top"]}
    >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>
          Paiements
        </Text>

      <Text style={styles.subtitle}>
        Détection automatique de tes paiements
      </Text>

      {hasNotificationAccess ? (
        <View style={styles.accessEnabled}>
          <View style={styles.accessEnabledIcon}>
            <Ionicons
              name="checkmark-circle"
              size={26}
              color="#22c55e"
            />
          </View>

          <View style={styles.statusContent}>
            <Text style={styles.accessEnabledTitle}>
              Détection active
            </Text>

            <Text style={styles.statusDescription}>
              LifeBoard surveille les paiements Google Wallet.
            </Text>
          </View>



          <TouchableOpacity
            style={styles.settingsButton}
            onPress={openNotificationAccess}
          >
            <Ionicons
              name="settings-outline"
              size={21}
              color="#888"
            />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <View style={styles.statusLine}>
            <View style={styles.statusIcon}>
              <Ionicons
                name="notifications"
                size={26}
                color="#f59e0b"
              />
            </View>

            <View style={styles.statusContent}>
              <Text style={styles.statusTitle}>
                Accès aux notifications
              </Text>

              <Text style={styles.statusDescription}>
                LifeBoard doit pouvoir lire les notifications
                de paiement.
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.button}
            onPress={openNotificationAccess}
          >
            <Text style={styles.buttonText}>
              Autoriser l'accès
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          LifeBoard
        </Text>
      </View>

      <TouchableOpacity
        style={styles.serverCard}
        activeOpacity={0.8}
        onPress={() => setShowServerModal(true)}
      >
        <View
          style={[
            styles.serverStatusDot,
            serverStatus === "online" &&
              styles.serverStatusOnline,
            serverStatus === "offline" &&
              styles.serverStatusOffline,
          ]}
        />

        <View style={styles.serverContent}>
          <Text style={styles.serverTitle}>
            {serverStatus === "online"
              ? "LifeBoard connecté"
              : serverStatus === "checking"
              ? "Recherche de LifeBoard..."
              : serverStatus === "offline"
              ? "LifeBoard hors ligne"
              : "Aucun LifeBoard connecté"}
          </Text>

          <Text style={styles.serverDescription}>
            {lifeBoardServer
              ? lifeBoardServer.baseUrl
              : "Appuie ici pour connecter ton LifeBoard"}
          </Text>
        </View>

        <Ionicons
          name="chevron-forward"
          size={20}
          color="#666"
        />
      </TouchableOpacity>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>
          Derniers paiements
        </Text>

        {notifications.length > 0 && (
          <TouchableOpacity
            onPress={clearNotifications}
          >
            <Text style={styles.clearText}>
              Effacer
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {notifications.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="receipt-outline"
            size={42}
            color="#555"
          />

          <Text style={styles.emptyText}>
            Aucun paiement détecté
          </Text>
        </View>
      ) : (
        <View>
          {notifications.map((item, index) => (
            <React.Fragment
              key={`${item.packageName}-${item.postTime}-${index}`}
            >
              {renderNotification({ item })}
            </React.Fragment>
          ))}
        </View>
      )}

    <Modal
      visible={selectedPayment !== null}
      transparent
      animationType="slide"
      onRequestClose={() =>
        setSelectedPayment(null)
      }
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedPayment && (() => {
              const payment = parsePayment(selectedPayment);

              return (
                <>
                  <View style={styles.modalHandle} />

                  <Text style={styles.modalTitle}>
                    Nouveau paiement
                  </Text>

                  <View style={styles.paymentSummary}>
                    <Text style={styles.paymentAmount}>
                      {payment.amount !== null
                        ? `${payment.amount
                            .toFixed(2)
                            .replace(".", ",")} €`
                        : "Montant inconnu"}
                    </Text>
                  </View>

                  <Text style={styles.fieldLabel}>
                    Description
                  </Text>

                  <TextInput
                    style={styles.descriptionInput}
                    value={operationDescription}
                    onChangeText={setOperationDescription}
                    placeholder="Ex : Restaurant - McDo"
                    placeholderTextColor="#666"
                    selectionColor="#818cf8"
                  />

                  <Text style={styles.fieldLabel}>
                    Compte
                  </Text>

                  <View style={styles.choiceContainer}>
                    {accounts.map((account) => (
                      <TouchableOpacity
                        key={account.id}
                        style={[
                          styles.choiceButton,
                          selectedAccount === account.id &&
                            styles.choiceButtonSelected,
                        ]}
                        onPress={() => {
                          setSelectedAccount(account.id);

                          // Si on change de compte,
                          // on réinitialise le budget choisi.
                          setSelectedBudget(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            selectedAccount === account.id &&
                              styles.choiceTextSelected,
                          ]}
                        >
                          {account.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>
                    Budget
                  </Text>

                  <Text style={styles.optionalLabel}>
                    Facultatif
                  </Text>

                  <View style={styles.choiceContainer}>
                    <TouchableOpacity
                      style={[
                        styles.choiceButton,
                        selectedBudget === null &&
                          styles.choiceButtonSelected,
                      ]}
                      onPress={() =>
                        setSelectedBudget(null)
                      }
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          selectedBudget === null &&
                            styles.choiceTextSelected,
                        ]}
                      >
                        Aucun budget
                      </Text>
                    </TouchableOpacity>

                    {budgets
                      .filter(
                        (budget) =>
                          !selectedAccount ||
                          budget.linkedAccountId ===
                            selectedAccount
                      )
                      .map((budget) => (
                        <TouchableOpacity
                          key={budget.id}
                          style={[
                            styles.choiceButton,
                            selectedBudget === budget.id &&
                              styles.choiceButtonSelected,
                          ]}
                          onPress={() =>
                            setSelectedBudget(budget.id)
                          }
                        >
                          <Text
                            style={[
                              styles.choiceText,
                              selectedBudget === budget.id &&
                                styles.choiceTextSelected,
                            ]}
                          >
                            {budget.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>

                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={styles.ignoreButton}
                      onPress={ignorePayment}
                    >
                      <Text style={styles.ignoreButtonText}>
                        Ignorer
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[
                        styles.validateButton,
                        !selectedAccount &&
                          styles.validateButtonDisabled,
                      ]}
                      disabled={!selectedAccount}
                      onPress={validatePayment}
                    >
                      <Text style={styles.validateButtonText}>
                        Valider
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              );
            })()}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>

    <Modal
      visible={editingOperation !== null}
      transparent
      animationType="slide"
      onRequestClose={() => {
        setEditingOperation(null);
        setSelectedAccount(null);
        setSelectedBudget(null);
      }}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={
          Platform.OS === "ios"
            ? "padding"
            : undefined
        }
      >
        <View
          style={[
            styles.modalOverlay,
            keyboardVisible &&
              styles.modalOverlayKeyboard,
          ]}
        >
          <View style={styles.modalContent}>
            {editingOperation && (
              <>
                <View style={styles.modalHandle} />

                <Text style={styles.modalTitle}>
                  Modifier l'opération
                </Text>

                <View style={styles.paymentSummary}>
                  <Text style={styles.paymentAmount}>
                    {editingOperation.amount
                      .toFixed(2)
                      .replace(".", ",")} €
                  </Text>
                </View>

                <Text style={styles.fieldLabel}>
                  Description
                </Text>

                <TextInput
                  style={styles.descriptionInput}
                  value={operationDescription}
                  onChangeText={setOperationDescription}
                  placeholder="Ex : Restaurant - McDo"
                  placeholderTextColor="#666"
                  selectionColor="#818cf8"
                />

                <Text style={styles.fieldLabel}>
                  Compte
                </Text>

                <View style={styles.choiceContainer}>
                  {accounts.map((account) => (
                    <TouchableOpacity
                      key={account.id}
                      style={[
                        styles.choiceButton,
                        selectedAccount === account.id &&
                          styles.choiceButtonSelected,
                      ]}
                      onPress={() => {
                        setSelectedAccount(account.id);

                        // Si on change de compte,
                        // on réinitialise le budget choisi.
                        setSelectedBudget(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.choiceText,
                          selectedAccount === account.id &&
                            styles.choiceTextSelected,
                        ]}
                      >
                        {account.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.fieldLabel}>
                  Budget
                </Text>

                <Text style={styles.optionalLabel}>
                  Facultatif
                </Text>

                <View style={styles.choiceContainer}>
                  <TouchableOpacity
                    style={[
                      styles.choiceButton,
                      selectedBudget === null &&
                        styles.choiceButtonSelected,
                    ]}
                    onPress={() =>
                      setSelectedBudget(null)
                    }
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        selectedBudget === null &&
                          styles.choiceTextSelected,
                      ]}
                    >
                      Aucun budget
                    </Text>
                  </TouchableOpacity>

                  {budgets
                    .filter(
                      (budget) =>
                        !selectedAccount ||
                        budget.linkedAccountId ===
                          selectedAccount
                    )
                    .map((budget) => (
                      <TouchableOpacity
                        key={budget.id}
                        style={[
                          styles.choiceButton,
                          selectedBudget === budget.id &&
                            styles.choiceButtonSelected,
                        ]}
                        onPress={() =>
                          setSelectedBudget(budget.id)
                        }
                      >
                        <Text
                          style={[
                            styles.choiceText,
                            selectedBudget === budget.id &&
                              styles.choiceTextSelected,
                          ]}
                        >
                          {budget.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                </View>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.ignoreButton}
                    onPress={() => {
                      setEditingOperation(null);
                      setSelectedAccount(null);
                      setSelectedBudget(null);
                    }}
                  >
                    <Text style={styles.ignoreButtonText}>
                      Annuler
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.validateButton,
                      !selectedAccount &&
                        styles.validateButtonDisabled,
                    ]}
                    disabled={!selectedAccount}
                    onPress={saveOperationChanges}
                  >
                    <Text style={styles.validateButtonText}>
                      Enregistrer
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>

    <Modal
      visible={showServerModal}
      transparent
      animationType="slide"
      onRequestClose={() =>
        setShowServerModal(false)
      }
    >
      <View
        style={[
          styles.modalOverlay,
          keyboardVisible &&
            styles.modalOverlayKeyboard,
        ]}
      >
        <View style={styles.modalContent}>
          <View style={styles.modalHandle} />

          {lifeBoardServer ? (
            <>
              <Text style={styles.modalTitle}>
                LifeBoard connecté
              </Text>

              <View style={styles.connectedServerInfo}>
                <View style={styles.connectedServerIcon}>
                  <Ionicons
                    name={
                      serverStatus === "online"
                        ? "checkmark-circle"
                        : "cloud-offline-outline"
                    }
                    size={30}
                    color={
                      serverStatus === "online"
                        ? "#22c55e"
                        : "#f59e0b"
                    }
                  />
                </View>

                <View style={styles.connectedServerContent}>
                  <Text style={styles.connectedServerName}>
                    {lifeBoardServer.name}
                  </Text>

                  <Text style={styles.connectedServerUrl}>
                    {lifeBoardServer.baseUrl}
                  </Text>

                  <Text
                    style={[
                      styles.connectedServerStatus,
                      serverStatus === "online"
                        ? styles.connectedServerStatusOnline
                        : styles.connectedServerStatusOffline,
                    ]}
                  >
                    {serverStatus === "online"
                      ? "En ligne"
                      : serverStatus === "checking"
                      ? "Vérification..."
                      : "Hors ligne"}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.disconnectButton}
                onPress={disconnectLifeBoard}
              >
                <Ionicons
                  name="unlink-outline"
                  size={22}
                  color="#ef4444"
                />

                <Text style={styles.disconnectButtonText}>
                  Déconnecter ce LifeBoard
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelQrButton}
                onPress={() =>
                  setShowServerModal(false)
                }
              >
                <Text style={styles.cancelQrButtonText}>
                  Fermer
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.modalTitle}>
                Connecter LifeBoard
              </Text>

              <Text style={styles.serverModalDescription}>
                Sur ton LifeBoard, ouvre Paramètres puis
                « Connecter un téléphone » et scanne le QR code affiché.
              </Text>

              <TouchableOpacity
                style={styles.scanQrButton}
                onPress={() => {
                  setShowServerModal(false);

                  router.push("/pair-lifeboard");
                }}
              >
                <Ionicons
                  name="qr-code-outline"
                  size={25}
                  color="white"
                />

                <Text style={styles.scanQrButtonText}>
                  Scanner le QR code
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelQrButton}
                onPress={() =>
                  setShowServerModal(false)
                }
              >
                <Text style={styles.cancelQrButtonText}>
                  Annuler
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>

    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>
        En attente de synchronisation
      </Text>

      {pendingOperations.length > 0 && (
        <View style={styles.counter}>
          <Text style={styles.counterText}>
            {pendingOperations.length}
          </Text>
        </View>
      )}
    </View>

    {pendingOperations.length > 0 && (
      <TouchableOpacity
        style={[
          styles.syncButton,
          serverStatus !== "online" &&
            styles.syncButtonDisabled,
        ]}
        disabled={isSyncing}
        activeOpacity={0.8}
        onPress={syncPendingOperations}
      >
        <Ionicons
          name="cloud-upload-outline"
          size={21}
          color="white"
        />

        <Text style={styles.syncButtonText}>
          {isSyncing
            ? "Synchronisation..."
            : serverStatus === "online"
            ? `Synchroniser avec LifeBoard (${pendingOperations.length})`
            : "LifeBoard hors ligne"}
        </Text>
      </TouchableOpacity>
    )}

    {pendingOperations.length === 0 ? (
      <View style={styles.emptySmall}>
        <Ionicons
          name="cloud-done-outline"
          size={34}
          color="#555"
        />

        <Text style={styles.emptyText}>
          Aucune opération en attente
        </Text>
      </View>
    ) : (
      <View>
        {pendingOperations.map((operation) => (
          <TouchableOpacity
            key={operation.id}
            style={styles.operationCard}
            activeOpacity={0.8}
            onPress={() => openOperationEditor(operation)}
          >
            <View style={styles.operationTop}>
              <View style={styles.operationIcon}>
                <Ionicons
                  name="wallet-outline"
                  size={22}
                  color="#f59e0b"
                />
              </View>

              <View style={styles.operationContent}>
                <Text style={styles.operationMerchant}>
                  {operation.merchant}
                </Text>

                <Text style={styles.operationDetails}>
                  {getAccountName(operation.account)}
                  {" · "}
                  {getBudgetName(operation.budget)}
                </Text>
              </View>

              <Text style={styles.operationAmount}>
                -{operation.amount
                  .toFixed(2)
                  .replace(".", ",")} €
              </Text>
            </View>

            <View style={styles.operationFooter}>
              <Text style={styles.operationDate}>
                {formatDate(operation.date)}
              </Text>

              <View style={styles.pendingSyncBadge}>
                <Ionicons
                  name="cloud-upload-outline"
                  size={14}
                  color="#f59e0b"
                />

                <Text style={styles.pendingSyncText}>
                  En attente
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        ))}
      </View>
        )}

        </ScrollView>
      </SafeAreaView>
    );
    }

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#101014",
  },

  scrollView: {
    flex: 1,
  },

  scrollContent: {
    padding: 20,
    paddingBottom: 60,
  },

  title: {
    color: "white",
    fontSize: 30,
    fontWeight: "bold",
  },

  subtitle: {
    color: "#888",
    marginTop: 5,
    marginBottom: 24,
  },

  card: {
    backgroundColor: "#1c1c24",
    borderRadius: 18,
    padding: 18,
  },

  statusLine: {
    flexDirection: "row",
  },

  statusIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#27272f",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  statusContent: {
    flex: 1,
  },

  statusTitle: {
    color: "white",
    fontSize: 17,
    fontWeight: "bold",
  },

  statusDescription: {
    color: "#888",
    marginTop: 4,
    lineHeight: 20,
  },

  button: {
    backgroundColor: "#4f46e5",
    padding: 13,
    borderRadius: 12,
    marginTop: 18,
  },

  buttonText: {
    color: "white",
    fontWeight: "bold",
    textAlign: "center",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 30,
    marginBottom: 14,
  },

  sectionTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },

  clearText: {
    color: "#ef4444",
    fontWeight: "bold",
  },

  list: {
    paddingBottom: 30,
  },

  empty: {
    backgroundColor: "#1c1c24",
    padding: 35,
    borderRadius: 18,
    alignItems: "center",
  },

  emptyText: {
    color: "#777",
    marginTop: 10,
  },

  notificationCard: {
    backgroundColor: "#1c1c24",
    borderRadius: 18,
    padding: 18,
    marginBottom: 12,
  },

  notificationHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },

  notificationIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#27272f",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  walletIcon: {
    backgroundColor: "#16251c",
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitle: {
    color: "white",
    fontSize: 17,
    fontWeight: "bold",
  },

  notificationDate: {
    color: "#666",
    fontSize: 12,
    marginTop: 3,
  },

  notificationText: {
    color: "#ccc",
    fontSize: 15,
    lineHeight: 21,
  },

  paymentTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  amount: {
    color: "#22c55e",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 12,
  },

  pending: {
    color: "#f59e0b",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 4,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
  },

  modalContent: {
    backgroundColor: "#1c1c24",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 22,
    paddingBottom: 35,
    maxHeight: "90%",
  },

  modalHandle: {
    width: 45,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#555",
    alignSelf: "center",
    marginBottom: 20,
  },

  modalTitle: {
    color: "white",
    fontSize: 22,
    fontWeight: "bold",
  },

  paymentSummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 25,
  },

  paymentMerchant: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
    flex: 1,
  },

  paymentAmount: {
    color: "#22c55e",
    fontSize: 22,
    fontWeight: "bold",
  },

  fieldLabel: {
    color: "#aaa",
    fontSize: 14,
    fontWeight: "bold",
    marginTop: 15,
    marginBottom: 10,
  },

  choiceContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  choiceButton: {
    backgroundColor: "#27272f",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#333",
  },

  choiceButtonSelected: {
    backgroundColor: "#4f46e5",
    borderColor: "#6366f1",
  },

  choiceText: {
    color: "#aaa",
    fontWeight: "600",
  },

  choiceTextSelected: {
    color: "white",
  },

  modalActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 30,
  },

  ignoreButton: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#27272f",
  },

  ignoreButtonText: {
    color: "#aaa",
    textAlign: "center",
    fontWeight: "bold",
  },

  validateButton: {
    flex: 1,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#4f46e5",
  },

  validateButtonDisabled: {
    opacity: 0.35,
  },

  validateButtonText: {
    color: "white",
    textAlign: "center",
    fontWeight: "bold",
  },

  counter: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#4f46e5",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 7,
  },

  counterText: {
    color: "white",
    fontWeight: "bold",
    fontSize: 12,
  },

  emptySmall: {
    backgroundColor: "#1c1c24",
    padding: 24,
    borderRadius: 18,
    alignItems: "center",
  },

  operationCard: {
    backgroundColor: "#1c1c24",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
  },

  operationTop: {
    flexDirection: "row",
    alignItems: "center",
  },

  operationIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#2b2418",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  operationContent: {
    flex: 1,
  },

  operationMerchant: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },

  operationDetails: {
    color: "#888",
    fontSize: 13,
    marginTop: 4,
  },

  operationAmount: {
    color: "#ef4444",
    fontSize: 17,
    fontWeight: "bold",
    marginLeft: 10,
  },

  operationFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 14,
  },

  operationDate: {
    color: "#666",
    fontSize: 12,
  },

  pendingSyncBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2b2418",
    paddingVertical: 5,
    paddingHorizontal: 9,
    borderRadius: 10,
    gap: 5,
  },

  pendingSyncText: {
    color: "#f59e0b",
    fontSize: 12,
    fontWeight: "600",
  },

  accessEnabled: {
    backgroundColor: "#16251c",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#23472e",
  },

  accessEnabledIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#1d3425",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  accessEnabledTitle: {
    color: "#22c55e",
    fontSize: 17,
    fontWeight: "bold",
  },

  settingsButton: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  serverCard: {
    backgroundColor: "#1c1c24",
    borderRadius: 18,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },

  serverStatusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#666",
    marginRight: 14,
  },

  serverStatusOnline: {
    backgroundColor: "#22c55e",
  },

  serverStatusOffline: {
    backgroundColor: "#ef4444",
  },

  serverContent: {
    flex: 1,
  },

  serverTitle: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },

  serverDescription: {
    color: "#777",
    fontSize: 12,
    marginTop: 4,
  },

  serverModalDescription: {
    color: "#888",
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 10,
  },

  serverInput: {
    backgroundColor: "#27272f",
    color: "white",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    borderWidth: 1,
    borderColor: "#333",
  },

  scanQrButton: {
    backgroundColor: "#4f46e5",
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  scanQrButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },

  cancelQrButton: {
    marginTop: 12,
    paddingVertical: 14,
  },

  cancelQrButtonText: {
    color: "#888",
    textAlign: "center",
    fontWeight: "600",
  },

  qrScannerContainer: {
    flex: 1,
    backgroundColor: "#000",
  },

  qrScannerOverlay: {
    flex: 1,
  },

  qrScannerHeader: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  qrCloseButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },

  qrScannerTitle: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },

  qrScannerCenter: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  qrTarget: {
    width: 270,
    height: 270,
    borderWidth: 3,
    borderColor: "#818cf8",
    borderRadius: 24,
  },

  qrScannerDescription: {
    color: "white",
    textAlign: "center",
    fontSize: 15,
    lineHeight: 21,
    marginTop: 25,
    paddingHorizontal: 50,
  },

  qrConnecting: {
    marginTop: 20,
    backgroundColor: "rgba(0,0,0,0.75)",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },

  qrConnectingText: {
    color: "#22c55e",
    fontWeight: "bold",
  },

  connectedServerInfo: {
    backgroundColor: "#27272f",
    borderRadius: 16,
    padding: 16,
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
  },

  connectedServerIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: "#1c1c24",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },

  connectedServerContent: {
    flex: 1,
  },

  connectedServerName: {
    color: "white",
    fontSize: 17,
    fontWeight: "bold",
  },

  connectedServerUrl: {
    color: "#777",
    fontSize: 12,
    marginTop: 4,
  },

  connectedServerStatus: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 5,
  },

  connectedServerStatusOnline: {
    color: "#22c55e",
  },

  connectedServerStatusOffline: {
    color: "#f59e0b",
  },

  disconnectButton: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#5f2525",
    backgroundColor: "#2b1818",
    paddingVertical: 15,
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  disconnectButtonText: {
    color: "#ef4444",
    fontSize: 15,
    fontWeight: "bold",
  },

  optionalLabel: {
    color: "#666",
    fontSize: 12,
    marginTop: -6,
    marginBottom: 10,
  },

  syncButton: {
    backgroundColor: "#4f46e5",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  syncButtonDisabled: {
    backgroundColor: "#3f3f46",
  },

  syncButtonText: {
    color: "white",
    fontSize: 15,
    fontWeight: "bold",
  },

  descriptionInput: {
    backgroundColor: "#27272f",
    color: "white",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#333",
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },

  keyboardAvoidingView: {
    flex: 1,
  },

  modalOverlayKeyboard: {
    paddingBottom: 250,
  },
});