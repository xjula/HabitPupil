import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, Surface, Card } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();

  const [todayProgress, setTodayProgress] = useState(0);
  const [completedCount, setCompletedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [streak, setStreak] = useState(0); 
  const [dynamicWeeklyData, setDynamicWeeklyData] = useState<any[]>([]);

  // Funkcja weryfikacji statusu dnia pod kątem serii (streak)
  const checkDayStatus = (dateStr: string, dateObj: Date, history: any, currentHabits: any[]) => {
    const entry = history[dateStr];
    
    if (entry !== undefined) {
      return typeof entry === 'object' ? entry.isCompleted : entry === true;
    }

    const dayOfWeek = dateObj.getDay();
    const activeHabitsForDay = currentHabits.filter((h: any) => 
      h.frequency ? h.frequency.includes(dayOfWeek) : true
    );
    
    if (activeHabitsForDay.length === 0) return true;
    
    return false;
  };

  useEffect(() => {
    const fetchStatsAndStreak = async () => {
      try {
        const currentUserEmail = await AsyncStorage.getItem('@currentUser');
        if (!currentUserEmail) return;

        // 1. POBIERANIE NAWYKÓW DLA DZISIEJSZEGO DNIA
        const storedHabits = await AsyncStorage.getItem(`@habits_${currentUserEmail}`);
        let progressPercent = 0;
        let habitsArray: any[] = [];

        if (storedHabits) {
          habitsArray = JSON.parse(storedHabits);
          const currentDayOfWeek = new Date().getDay();
          
          const activeToday = habitsArray.filter((h: any) => 
            h.frequency ? h.frequency.includes(currentDayOfWeek) : true
          );

          const total = activeToday.length;
          const completed = activeToday.filter((h: any) => h.completed).length;
          
          setTotalCount(total);
          setCompletedCount(completed);
          
          progressPercent = total > 0 ? Math.round((completed / total) * 100) : 100;
          setTodayProgress(progressPercent);
        }

        // 2. OBLICZANIE DYNAMICZNEJ SERII (STREAK)
        const storedHistory = await AsyncStorage.getItem(`@history_${currentUserEmail}`);
        const history = storedHistory ? JSON.parse(storedHistory) : {};
        
        let currentStreak = 0;
        let checkDate = new Date(); 
        const todayStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

        while (true) {
          const dateStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;
          
          const isCompleted = checkDayStatus(dateStr, checkDate, history, habitsArray);

          if (isCompleted) {
            currentStreak++;
            checkDate.setDate(checkDate.getDate() - 1); 
          } else {
            if (dateStr === todayStr) {
               checkDate.setDate(checkDate.getDate() - 1);
               continue; 
            }
            break; 
          }
        }
        setStreak(currentStreak);

        // 3. GENEROWANIE WYKRESU AKTYWNOŚCI (DOKŁADNY PROCENT Z HISTORII)
        const dayNames = ['Nie', 'Pon', 'Wto', 'Śro', 'Czw', 'Pią', 'Sob'];
        const newWeeklyData = [];
        const today = new Date();

        for (let i = 6; i >= 0; i--) {
          const d = new Date(today);
          d.setDate(today.getDate() - i);
          const dStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          
          let val = 0;
          if (i === 0) {
            val = progressPercent; 
          } else {
            const entry = history[dStr];
            if (entry !== undefined) {
              if (typeof entry === 'object' && entry.habitsSnapshot) {
                const snapshot = entry.habitsSnapshot;
                if (snapshot.length === 0) {
                  val = 100; // Dzień wolny z definicji daje 100% słupka
                } else {
                  let tTargets = 0;
                  let tCurrents = 0;
                  snapshot.forEach((h: any) => {
                    tTargets += Number(h.targetCount || 0);
                    tCurrents += Number(h.currentCount || 0);
                  });
                  val = tTargets > 0 ? Math.round((tCurrents / tTargets) * 100) : 100;
                }
              } else {
                // Zabezpieczenie dla starych danych logicznych (true/false)
                val = entry === true ? 100 : 0; 
              }
            } else {
              // Brak wpisu w bazie - sprawdzamy czy to był dzień wolny w grafiku
              const dayOfWeek = d.getDay();
              const activeHabitsForDay = habitsArray.filter((h: any) => 
                h.frequency ? h.frequency.includes(dayOfWeek) : true
              );
              val = activeHabitsForDay.length === 0 ? 100 : 0;
            }
          }

          newWeeklyData.push({ day: dayNames[d.getDay()], value: val });
        }
        setDynamicWeeklyData(newWeeklyData);

      } catch (e) {
        console.error("Błąd statystyk", e);
      }
    };

    if (isFocused) fetchStatsAndStreak();
  }, [isFocused]);

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top + 20 }]} showsVerticalScrollIndicator={false}>
      <Text variant="headlineMedium" style={styles.headerTitle}>Twoje Postępy</Text>

      <Card style={styles.streakCard}>
        <Card.Content style={styles.streakContent}>
          <View>
            <Text variant="titleMedium" style={styles.streakLabel}>Obecna seria</Text>
            <Text variant="displayMedium" style={styles.streakNumber}>
              {streak} {streak === 1 ? 'Dzień' : 'Dni'}
            </Text>
          </View>
          <MaterialCommunityIcons name="fire" size={60} color={streak > 0 ? "#FF9800" : "#CCC"} />
        </Card.Content>
      </Card>

      <Surface style={styles.chartSurface} elevation={2}>
        <Text variant="titleLarge" style={styles.chartTitle}>Aktywność (7 dni)</Text>
        <View style={styles.chartContainer}>
          {dynamicWeeklyData.map((item, index) => (
            <View key={index} style={styles.barWrapper}>
              <View style={styles.barBackground}>
                <View style={[styles.barFill, { height: `${item.value}%`, backgroundColor: item.value === 100 ? '#4CAF50' : '#6750A4' }]} />
              </View>
              <Text variant="labelSmall" style={[styles.dayLabel, index === 6 && { fontWeight: 'bold', color: '#6750A4' }]}>
                {item.day}
              </Text>
            </View>
          ))}
        </View>
      </Surface>

      <Card style={styles.summaryCard}>
        <Card.Content>
          <Text variant="titleMedium">Dzisiejsze podsumowanie</Text>
          <Text variant="bodyMedium" style={styles.summaryText}>
            {totalCount > 0 ? (
              `Wykonano dzisiaj ${completedCount} z ${totalCount} celów (${todayProgress}%).`
            ) : (
              "Dzisiaj masz dzień wolny! Twój pupil odpoczywa. 🏖️"
            )}
          </Text>
        </Card.Content>
      </Card>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', paddingHorizontal: 20 },
  headerTitle: { fontWeight: 'bold', marginBottom: 20 },
  streakCard: { backgroundColor: '#FFF3E0', marginBottom: 20, borderRadius: 15 },
  streakContent: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streakLabel: { color: '#E65100', fontWeight: '600' },
  streakNumber: { color: '#E65100', fontWeight: 'bold' },
  chartSurface: { padding: 20, borderRadius: 15, backgroundColor: '#fff', marginBottom: 20 },
  chartTitle: { fontWeight: '600', marginBottom: 20 },
  chartContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', height: 180 },
  barWrapper: { alignItems: 'center', width: 30 },
  barBackground: { height: 140, width: 16, backgroundColor: '#F0F0F0', borderRadius: 8, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 8 },
  dayLabel: { marginTop: 8, color: '#666' },
  summaryCard: { backgroundColor: '#fff', borderRadius: 15 },
  summaryText: { marginTop: 10, color: '#555', lineHeight: 22 },
});