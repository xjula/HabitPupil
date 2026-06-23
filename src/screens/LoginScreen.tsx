import React, { useState, useEffect } from 'react';
import { StyleSheet, View, KeyboardAvoidingView, Platform, ScrollView, Alert } from 'react-native';
import { TextInput, Button, Text, Surface } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function LoginScreen({ onLoginSuccess }: { onLoginSuccess: () => void }) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Stan sprawdzający, czy użytkownik był już wcześniej zalogowany
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  // 1. Sprawdzanie przy starcie aplikacji, czy ktoś jest już zalogowany
  useEffect(() => {
    const checkSession = async () => {
      try {
        const currentUser = await AsyncStorage.getItem('@currentUser');
        if (currentUser) {
          // Jeśli jest token zalogowanego użytkownika, pomiń ekran logowania
          onLoginSuccess();
        } else {
          setIsCheckingSession(false);
        }
      } catch (error) {
        setIsCheckingSession(false);
      }
    };
    checkSession();
  }, []);

  // 2. Główna funkcja logowania / rejestracji
  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Uwaga", "Proszę wpisać email i hasło.");
      return;
    }

    setLoading(true);
    const userKey = `@user_${email.toLowerCase().trim()}`;

    try {
      if (isRegister) {
        // --- REJESTRACJA ---
        const existingUser = await AsyncStorage.getItem(userKey);
        if (existingUser) {
          Alert.alert("Błąd", "Konto z tym adresem email już istnieje!");
          setLoading(false);
          return;
        }
        
        // Zapisujemy hasło do bazy przypisane do tego emaila
        await AsyncStorage.setItem(userKey, JSON.stringify({ password }));
        // Ustawiamy tego użytkownika jako aktualnie zalogowanego
        await AsyncStorage.setItem('@currentUser', email.toLowerCase().trim());
        
        onLoginSuccess();
      } else {
        // --- LOGOWANIE ---
        const userData = await AsyncStorage.getItem(userKey);
        if (!userData) {
          Alert.alert("Błąd", "Nie znaleziono konta z tym adresem email.");
          setLoading(false);
          return;
        }
        
        const parsedData = JSON.parse(userData);
        if (parsedData.password !== password) {
          Alert.alert("Błąd", "Nieprawidłowe hasło.");
          setLoading(false);
          return;
        }
        
        await AsyncStorage.setItem('@currentUser', email.toLowerCase().trim());
        onLoginSuccess();
      }
    } catch (error) {
      Alert.alert("Błąd", "Wystąpił problem z systemem logowania.");
    }
    
    setLoading(false);
  };

  if (isCheckingSession) {
    return <View style={styles.container} />;
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'} 
      style={styles.container}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Surface style={styles.surface} elevation={2}>
          <View style={styles.logoContainer}>
            <Text variant="displaySmall" style={styles.logoEmoji}>🐱</Text>
            <Text variant="headlineSmall" style={styles.appName}>HabitPupil</Text>
          </View>

          <Text variant="bodyMedium" style={styles.subtitle}>
            {isRegister ? 'Stwórz konto, by zaopiekować się pupilem' : 'Zaloguj się, by wykonać swoje nawyki'}
          </Text>

          <TextInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            mode="outlined"
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />

          <TextInput
            label="Hasło"
            value={password}
            onChangeText={setPassword}
            mode="outlined"
            secureTextEntry
            style={styles.input}
          />

          <Button 
            mode="contained" 
            onPress={handleAuth} 
            loading={loading}
            style={styles.button}
          >
            {isRegister ? 'Zarejestruj się' : 'Zaloguj się'}
          </Button>

          <Button 
            mode="text" 
            onPress={() => setIsRegister(!isRegister)} 
            style={styles.switchButton}
          >
            {isRegister ? 'Masz już konto? Zaloguj się' : 'Nie masz konta? Zarejestruj się'}
          </Button>
        </Surface>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  surface: {
    padding: 24,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'stretch',
  },
  logoContainer: {
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 20,
  },
  logoEmoji: {
    fontSize: 60,
    lineHeight: Platform.OS === 'ios' ? 75 : undefined, 
    textAlign: 'center',
  },
  appName: {
    fontWeight: 'bold',
    color: '#6750A4',
  },
  subtitle: {
    textAlign: 'center',
    color: '#666',
    marginBottom: 24,
  },
  input: {
    marginBottom: 12,
  },
  button: {
    marginTop: 12,
    paddingVertical: 4,
  },
  switchButton: {
    marginTop: 8,
  },
});