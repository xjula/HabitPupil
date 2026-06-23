import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack'; 
import { PaperProvider, MD3LightTheme } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Ekrany
import LoginScreen from './src/screens/LoginScreen';
import MainScreen from './src/screens/MainScreen';
import StatsScreen from './src/screens/StatsScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import PetSetupScreen from './src/screens/PetSetupScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// 1. WYDZIELAMY ZAKŁADKI DO OSOBNEGO KOMPONENTU
function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'Główny') iconName = focused ? 'check-circle' : 'check-circle-outline';
          else if (route.name === 'Statystyki') iconName = focused ? 'chart-bar' : 'chart-bar';
          else if (route.name === 'Kalendarz') iconName = focused ? 'calendar-month' : 'calendar-month-outline';
          else if (route.name === 'Ustawienia') iconName = focused ? 'cog' : 'cog-outline';
          else iconName = 'help-circle'; 

          return <MaterialCommunityIcons name={iconName as any} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#6750A4',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen name="Główny" component={MainScreen} />
      <Tab.Screen name="Statystyki" component={StatsScreen} />
      <Tab.Screen name="Kalendarz" component={CalendarScreen} />
      <Tab.Screen name="Ustawienia" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

// 2. GŁÓWNY KOMPONENT APP
export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [hasPet, setHasPet] = useState<boolean | null>(null);

  useEffect(() => {
    const checkPet = async () => {
      if (isLoggedIn) {
        const email = await AsyncStorage.getItem('@currentUser');
        if (email) {
          const storedPet = await AsyncStorage.getItem(`@pet_${email}`);
          setHasPet(!!storedPet);
        }
      }
    };
    checkPet();
  }, [isLoggedIn]);

  // EKRAN LOGOWANIA
  if (!isLoggedIn) {
    return (
      <PaperProvider theme={MD3LightTheme}>
        <LoginScreen onLoginSuccess={() => setIsLoggedIn(true)} />
      </PaperProvider>
    );
  }

  if (hasPet === null) {
    return null; 
  }

  // SYSTEM NAWIGACJI PO ZALOGOWANIU
  return (
    <PaperProvider theme={MD3LightTheme}>
      <NavigationContainer>
        <Stack.Navigator 
          screenOptions={{ headerShown: false }} 
          initialRouteName={hasPet ? "MainTabs" : "PetSetup"} 
        >
          <Stack.Screen name="PetSetup" component={PetSetupScreen} />
          <Stack.Screen name="MainTabs" component={MainTabs} />
        </Stack.Navigator>
      </NavigationContainer>
    </PaperProvider>
  );
}