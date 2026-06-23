import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, DevSettings, Platform, ScrollView } from 'react-native';
import { Text, Surface, Button, Avatar, List, Switch, Divider, Portal, Modal, TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';

// --- IMPORTY DO OBSŁUGI PLIKÓW PDF ---
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Asset } from 'expo-asset';
import * as Notifications from 'expo-notifications';

// Zaktualizowany handler powiadomień
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, 
    shouldShowList: true,   
    shouldPlaySound: true,  
    shouldSetBadge: false,
  }),
});

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [userEmail, setUserEmail] = useState('');
  
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [notificationTime, setNotificationTime] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);

  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    const fetchUserAndSettings = async () => {
      const email = await AsyncStorage.getItem('@currentUser');
      if (email) setUserEmail(email);

      const notifSettings = await AsyncStorage.getItem(`@notifications_${email}`);
      const savedTime = await AsyncStorage.getItem(`@notifTime_${email}`);

      if (notifSettings === 'true') {
        setNotificationsEnabled(true);
      }
      
      if (savedTime) {
        setNotificationTime(new Date(savedTime));
      } else {
        const defaultTime = new Date();
        defaultTime.setHours(9, 0, 0, 0); 
        setNotificationTime(defaultTime);
      }
    };
    fetchUserAndSettings();
  }, []);

  // --- LOGIKA OTWIERANIA PDF ---
  const openPDF = async (assetRequire: any, fileName: string) => {
    try {
      const [asset] = await Asset.loadAsync(assetRequire);

      if (!asset.localUri) {
        Alert.alert("Błąd", "Nie udało się załadować pliku z pamięci aplikacji.");
        return;
      }

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(asset.localUri, { 
          mimeType: 'application/pdf', 
          UTI: 'com.adobe.pdf' 
        });
      } else {
        Alert.alert("Błąd", "Twoje urządzenie nie posiada czytnika PDF.");
      }
    } catch (e: any) {
      console.error("Szczegóły błędu PDF: ", e);
      Alert.alert("Błąd otwierania", e.message || "Wystąpił nieoczekiwany problem z plikiem.");
    }
  };

  // --- LOGIKA POWIADOMIEŃ ---
  const scheduleDailyNotification = async (time: Date) => {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: "Twój pupil czeka! 🐾",
        body: "Czas zaliczyć dzisiejsze nawyki. Pamiętaj, że każdy dzień się liczy!",
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: time.getHours(),
        minute: time.getMinutes(),
      },
    });
  };

  const toggleNotifications = async (value: boolean) => {
    if (value) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        Alert.alert("Brak uprawnień", "Musisz zezwolić na powiadomienia w ustawieniach telefonu.");
        setNotificationsEnabled(false);
        return;
      }

      setNotificationsEnabled(true);
      AsyncStorage.setItem(`@notifications_${userEmail}`, 'true');

      await Notifications.scheduleNotificationAsync({
        content: {
          title: "HabitPupil czuwa nad Twoimi celami! 🐾",
          body: "Powiadomienia zostały pomyślnie włączone. Będę Ci przypominać o zadaniach!",
          sound: true,
        },
        trigger: null,
      });

      scheduleDailyNotification(notificationTime);

    } else {
      setNotificationsEnabled(false);
      AsyncStorage.setItem(`@notifications_${userEmail}`, 'false');
      await Notifications.cancelAllScheduledNotificationsAsync();
    }
  };

  const onChangeTime = async (event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    
    if (selectedDate) {
      setNotificationTime(selectedDate);
      if (userEmail) {
        await AsyncStorage.setItem(`@notifTime_${userEmail}`, selectedDate.toISOString());
      }
      
      if (notificationsEnabled) {
        await Notifications.cancelAllScheduledNotificationsAsync();
        scheduleDailyNotification(selectedDate);
      }
    }
  };

  // --- LOGIKA PROFILU ---
  const handleLogout = () => {
    Alert.alert(
      "Wylogowanie",
      "Czy na pewno chcesz się wylogować?",
      [
        { text: "Anuluj", style: "cancel" },
        { 
          text: "Wyloguj", 
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.removeItem('@currentUser');
            if (__DEV__) {
              DevSettings.reload();
            } else {
              Alert.alert("Wylogowano!", "Uruchom aplikację ponownie.");
            }
          } 
        }
      ]
    );
  };

  const showPasswordModal = () => {
    setCurrentPassword('');
    setNewPassword('');
    setPasswordModalVisible(true);
  };

  const hidePasswordModal = () => setPasswordModalVisible(false);

  const handleChangePassword = async () => {
    if (!currentPassword.trim() || !newPassword.trim()) {
      Alert.alert("Błąd", "Proszę wypełnić oba pola.");
      return;
    }

    try {
      const userKey = `@user_${userEmail}`;
      const userData = await AsyncStorage.getItem(userKey);
      
      if (userData) {
        const parsedData = JSON.parse(userData);
        
        if (parsedData.password !== currentPassword) {
          Alert.alert("Błąd", "Błędne aktualne hasło.");
          return;
        }

        await AsyncStorage.setItem(userKey, JSON.stringify({ password: newPassword }));
        Alert.alert("Sukces", "Twoje hasło zostało pomyślnie zmienione!");
        hidePasswordModal();
      }
    } catch (error) {
      Alert.alert("Błąd", "Wystąpił problem podczas zmiany hasła.");
    }
  };

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top + 20 }]} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text variant="headlineMedium" style={styles.headerTitle}>Ustawienia</Text>

      <Surface style={styles.profileCard} elevation={2}>
        <View style={styles.profileHeader}>
          <Avatar.Icon size={60} icon="account" style={{ backgroundColor: '#6750A4' }} />
          <View style={styles.profileInfo}>
            <Text variant="titleLarge" style={{ fontWeight: 'bold' }}>Twój Profil</Text>
            <Text variant="bodyMedium" style={{ color: '#666' }}>{userEmail}</Text>
          </View>
        </View>
      </Surface>

      <Surface style={styles.settingsList} elevation={1}>
        <List.Item
          title="Powiadomienia"
          description="Otrzymuj przypomnienia o nawykach"
          left={props => <List.Icon {...props} icon="bell-outline" />}
          right={() => (
            <Switch 
              value={notificationsEnabled} 
              onValueChange={toggleNotifications} 
              color="#6750A4" 
            />
          )}
        />
        
        {notificationsEnabled && (
          <>
            <Divider />
            <List.Item
              title="Godzina przypomnienia"
              description={Platform.OS === 'android' ? notificationTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined}
              left={props => <List.Icon {...props} icon="clock-outline" />}
              onPress={() => Platform.OS === 'android' ? setShowPicker(true) : null}
              right={() => Platform.OS === 'ios' ? (
                <DateTimePicker
                  value={notificationTime}
                  mode="time"
                  display="default"
                  onChange={onChangeTime}
                  style={{ width: 100, alignSelf: 'center' }}
                />
              ) : null}
            />
            {Platform.OS === 'android' && showPicker && (
              <DateTimePicker
                value={notificationTime}
                mode="time"
                is24Hour={true}
                display="default"
                onChange={onChangeTime}
              />
            )}
          </>
        )}

        <Divider />
        <List.Item
          title="Zmień hasło"
          description="Zaktualizuj swoje dane logowania"
          left={props => <List.Icon {...props} icon="lock-outline" />}
          right={props => <List.Icon {...props} icon="chevron-right" />}
          onPress={showPasswordModal}
        />
      </Surface>

      {/* --- NOWA SEKCJA: DOKUMENTACJA --- */}
      <Text variant="titleMedium" style={styles.sectionTitle}>Pomoc i Dokumentacja</Text>
      <Surface style={styles.settingsList} elevation={1}>
        <List.Item
          title="Instrukcja obsługi"
          description="Dowiedz się jak działa aplikacja"
          left={props => <List.Icon {...props} icon="book-open-page-variant-outline" />}
          right={props => <List.Icon {...props} icon="download-circle-outline" />}
          onPress={() => openPDF(require('../../assets/instrukcja.pdf'), 'instrukcja.pdf')}
        />
        <Divider />
        <List.Item
          title="FAQ i Pytania"
          description="Rozwiązania najczęstszych problemów"
          left={props => <List.Icon {...props} icon="help-circle-outline" />}
          right={props => <List.Icon {...props} icon="download-circle-outline" />}
          onPress={() => openPDF(require('../../assets/faq.pdf'), 'faq.pdf')}
        />
      </Surface>

      <Button 
        mode="contained-tonal" 
        textColor="#d32f2f" 
        buttonColor="#ffebee"
        style={styles.logoutButton}
        icon="logout"
        onPress={handleLogout}
      >
        Wyloguj się
      </Button>

      <Portal>
        <Modal 
          visible={passwordModalVisible} 
          onDismiss={hidePasswordModal} 
          contentContainerStyle={styles.modalContainer}
        >
          <Text variant="headlineSmall" style={{ marginBottom: 20, fontWeight: 'bold' }}>
            Zmiana hasła
          </Text>
          
          <TextInput 
            label="Aktualne hasło" 
            value={currentPassword} 
            onChangeText={setCurrentPassword} 
            mode="outlined" 
            secureTextEntry
            style={{ marginBottom: 15 }} 
          />
          
          <TextInput 
            label="Nowe hasło" 
            value={newPassword} 
            onChangeText={setNewPassword} 
            mode="outlined" 
            secureTextEntry
            style={{ marginBottom: 20 }} 
          />
          
          <Button mode="contained" onPress={handleChangePassword}>
            Zapisz nowe hasło
          </Button>
          <Button mode="text" onPress={hidePasswordModal} style={{ marginTop: 5 }}>
            Anuluj
          </Button>
        </Modal>
      </Portal>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', paddingHorizontal: 20 },
  headerTitle: { fontWeight: 'bold', marginBottom: 20, color: '#333' },
  profileCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, marginBottom: 25 },
  profileHeader: { flexDirection: 'row', alignItems: 'center' },
  profileInfo: { marginLeft: 20, flex: 1 },
  sectionTitle: { fontWeight: 'bold', color: '#666', marginBottom: 10, marginLeft: 5 },
  settingsList: { backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', marginBottom: 30 },
  logoutButton: { paddingVertical: 8, borderRadius: 15 },
  modalContainer: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 15 },
});