import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, FlatList } from 'react-native';
import { Text, Surface, Portal, Modal, Card, Button, IconButton } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useIsFocused } from '@react-navigation/native';

LocaleConfig.locales['pl'] = {
  monthNames: ['Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec', 'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień'],
  monthNamesShort: ['Sty', 'Lut', 'Mar', 'Kwi', 'Maj', 'Cze', 'Lip', 'Sie', 'Wrz', 'Paź', 'Lis', 'Gru'],
  dayNames: ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'],
  dayNamesShort: ['Nie', 'Pon', 'Wto', 'Śro', 'Czw', 'Pią', 'Sob'],
  today: 'Dzisiaj'
};
LocaleConfig.defaultLocale = 'pl';

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  
  const [markedDates, setMarkedDates] = useState<any>({});
  const [historyDataState, setHistoryDataState] = useState<any>({});
  const [allCurrentHabits, setAllCurrentHabits] = useState<any[]>([]); 

  // Stany dla modala
  const [selectedDate, setSelectedDate] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [dayHabits, setDayHabits] = useState<any[]>([]);

  useEffect(() => {
    const fetchHistoryAndSync = async () => {
      const historyDisplay: any = {};

      try {
        const currentUserEmail = await AsyncStorage.getItem('@currentUser');
        if (!currentUserEmail) return;

        // Pobieramy całą historię
        const storedHistory = await AsyncStorage.getItem(`@history_${currentUserEmail}`);
        const historyData = storedHistory ? JSON.parse(storedHistory) : {};
        setHistoryDataState(historyData);

        // Pobieramy obecne nawyki (żeby móc zrekonstruować puste dni w kalendarzu)
        const storedHabits = await AsyncStorage.getItem(`@habits_${currentUserEmail}`);
        if (storedHabits) {
          setAllCurrentHabits(JSON.parse(storedHabits));
        }

        // Mapowanie na kropki w kalendarzu
        Object.keys(historyData).forEach(dateKey => {
          const entry = historyData[dateKey];
          const isCompleted = typeof entry === 'object' ? entry.isCompleted : entry;

          if (isCompleted === true) {
            historyDisplay[dateKey] = { selected: true, selectedColor: '#4CAF50', marked: true, dotColor: 'white' };
          } else {
            historyDisplay[dateKey] = { selected: true, selectedColor: '#6750A4', marked: true, dotColor: 'white' };
          }
        });

      } catch (e) {
        console.error("Błąd kalendarza", e);
      }

      setMarkedDates(historyDisplay);
    };

    if (isFocused) fetchHistoryAndSync();
  }, [isFocused]);

  // Funkcja odpalana po kliknięciu na dzień
  const onDayPress = (day: any) => {
    const dateString = day.dateString;
    setSelectedDate(dateString);

    const entry = historyDataState[dateString];
    
    if (entry && typeof entry === 'object' && entry.habitsSnapshot) {
      setDayHabits(entry.habitsSnapshot);
    } else {
  
      const [year, month, d] = dateString.split('-');
      const dateObj = new Date(Number(year), Number(month) - 1, Number(d));
      const dayOfWeek = dateObj.getDay();

      const missedHabits = allCurrentHabits
        .filter(h => h.frequency && h.frequency.includes(dayOfWeek))
        .map(h => ({
          id: h.id,
          name: h.name,
          completed: false,
          currentCount: 0,
          targetCount: h.targetCount
        }));

      setDayHabits(missedHabits);
    }
    
    setModalVisible(true);
  };

  const toggleRetroactiveHabit = async (habitId: string) => {
    // 1. Aktualizujemy kliknięty nawyk na liście modala
    const updatedHabits = dayHabits.map(h => {
      if (h.id === habitId) {
        const isNowCompleted = !h.completed;
        return {
          ...h,
          completed: isNowCompleted,
          currentCount: isNowCompleted ? h.targetCount : 0 // Ustawiamy na max albo zero
        };
      }
      return h;
    });

    setDayHabits(updatedHabits);

    // 2. Sprawdzamy, czy ten dzień po naszej zmianie zasługuje na zielony kolor (100%)
    const isDayCompleted = updatedHabits.length > 0 && updatedHabits.every(h => h.completed);

    // 3. Aktualizujemy stan główny historii
    const newHistoryData = { ...historyDataState };
    newHistoryData[selectedDate] = {
      isCompleted: isDayCompleted,
      habitsSnapshot: updatedHabits
    };
    setHistoryDataState(newHistoryData);

    // 4. Aktualizujemy kropkę na kalendarzu na żywo
    const newMarkedDates = { ...markedDates };
    if (updatedHabits.length > 0) {
      newMarkedDates[selectedDate] = {
        selected: true,
        selectedColor: isDayCompleted ? '#4CAF50' : '#6750A4',
        marked: true,
        dotColor: 'white'
      };
    }
    setMarkedDates(newMarkedDates);

    // 5. Zapisujemy zaktualizowaną historię do pamięci telefonu
    try {
      const email = await AsyncStorage.getItem('@currentUser');
      if (email) {
        await AsyncStorage.setItem(`@history_${email}`, JSON.stringify(newHistoryData));
      }
    } catch (e) {
      console.error("Błąd zapisu wstecznego nawyku", e);
    }
  };

  return (
    <ScrollView 
      style={[styles.container, { paddingTop: insets.top + 20 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text variant="headlineMedium" style={styles.headerTitle}>Twoja Historia</Text>

      <Surface style={styles.calendarSurface} elevation={2}>
        <Calendar
          markedDates={markedDates}
          onDayPress={onDayPress}
          firstDay={1} // Poniedziałek
          theme={{
            backgroundColor: '#ffffff',
            calendarBackground: '#ffffff',
            textSectionTitleColor: '#b6c1cd',
            selectedDayBackgroundColor: '#6750A4',
            selectedDayTextColor: '#ffffff',
            todayTextColor: '#6750A4',
            dayTextColor: '#2d4150',
            textDisabledColor: '#d9e1e8',
            dotColor: '#6750A4',
            selectedDotColor: '#ffffff',
            arrowColor: '#6750A4',
            monthTextColor: '#2d4150',
            indicatorColor: '#6750A4',
            textDayFontWeight: '400',
            textMonthFontWeight: 'bold',
            textDayHeaderFontWeight: '500',
            textDayFontSize: 16,
            textMonthFontSize: 18,
            textDayHeaderFontSize: 14
          }}
        />
      </Surface>

      <Surface style={styles.infoSurface} elevation={1}>
        <Text variant="titleMedium" style={{ marginBottom: 10 }}>Legenda</Text>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
          <Text variant="bodyMedium">Wszystkie nawyki wykonane</Text>
        </View>
        <View style={styles.legendRow}>
          <View style={[styles.legendDot, { backgroundColor: '#6750A4' }]} />
          <Text variant="bodyMedium">Część nawyków / Zapomniany dzień</Text>
        </View>
      </Surface>

      <Portal>
        <Modal visible={modalVisible} onDismiss={() => setModalVisible(false)} contentContainerStyle={styles.modalContainer}>
          <Text variant="headlineSmall" style={styles.modalTitle}>Data: {selectedDate}</Text>

          {dayHabits.length > 0 ? (
            <>
              {/* Zachęcamy użytkownika do klikania */}
              <Text variant="bodyMedium" style={styles.modalSubtitle}>
                Jeśli zapomniano o wykonaniu niektórych nawyków, kliknij kółko z prawej strony.
              </Text>

              <FlatList
                data={dayHabits}
                keyExtractor={(item) => item.id}
                style={{ maxHeight: 350 }}
                renderItem={({ item }) => (
                  <Card style={styles.habitCard}>
                    <Card.Content style={styles.cardContent}>
                      <View style={{ flex: 1 }}>
                        <Text variant="titleMedium" style={item.completed ? styles.completedText : styles.activeText}>
                          {item.name}
                        </Text>
                        <Text variant="bodySmall" style={{ color: '#6750A4', marginTop: 2 }}>
                          {item.completed ? "Zaliczone!" : "Niezaliczone"}
                        </Text>
                      </View>
                      
                      {/* INTERAKTYWNY PRZYCISK */}
                      <IconButton
                        icon={item.completed ? "check-circle" : "circle-outline"}
                        iconColor={item.completed ? "#4CAF50" : "#999"}
                        size={32}
                        onPress={() => toggleRetroactiveHabit(item.id)}
                        style={{ margin: 0 }}
                      />
                    </Card.Content>
                  </Card>
                )}
              />
            </>
          ) : (
            <View style={styles.emptyState}>
              <IconButton icon="emoticon-happy-outline" size={60} iconColor="#ccc" />
              <Text variant="bodyLarge" style={{ color: '#666', textAlign: 'center', marginTop: 10 }}>
                Twój pupil miał tego dnia całkowicie wolne! Brak zaplanowanych nawyków.
              </Text>
            </View>
          )}

          <Button mode="contained" onPress={() => setModalVisible(false)} style={{ marginTop: 20 }}>
            Gotowe
          </Button>
        </Modal>
      </Portal>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', paddingHorizontal: 20 },
  headerTitle: { fontWeight: 'bold', marginBottom: 20, color: '#333' },
  calendarSurface: { borderRadius: 15, overflow: 'hidden', marginBottom: 20 },
  infoSurface: { padding: 20, borderRadius: 15, backgroundColor: '#fff' },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  legendDot: { width: 16, height: 16, borderRadius: 8, marginRight: 10 },
  modalContainer: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20 },
  modalTitle: { fontWeight: 'bold', color: '#6750A4', marginBottom: 5 },
  modalSubtitle: { color: '#666', marginBottom: 15 },
  habitCard: { marginBottom: 10, backgroundColor: '#f4f4f4', elevation: 0 },
  cardContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  activeText: { fontWeight: 'bold', color: '#333' },
  completedText: { textDecorationLine: 'line-through', color: '#888', fontWeight: 'bold' },
  emptyState: { alignItems: 'center', paddingVertical: 20, paddingHorizontal: 10 }
});