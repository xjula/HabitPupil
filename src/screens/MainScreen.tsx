import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, FlatList, Alert, Image, Modal as RNModal, Platform, Animated, TouchableOpacity } from 'react-native';
import { Text, Card, IconButton, ProgressBar, Surface, Portal, Modal, TextInput, Button } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

interface Habit {
  id: string;
  name: string;
  completed: boolean;
  targetCount: number;
  currentCount: number;
  photos: string[];
  frequency: number[];
}

const WEEK_DAYS = [
  { id: 1, label: 'Pn' }, { id: 2, label: 'Wt' }, { id: 3, label: 'Śr' },
  { id: 4, label: 'Cz' }, { id: 5, label: 'Pt' }, { id: 6, label: 'Sb' }, { id: 0, label: 'Nd' },
];

const PET_IMAGES: any = {
  cat: require('../../assets/cat.png'),
  dog: require('../../assets/dog.png'),
  duck: require('../../assets/duck.png'),
  bird: require('../../assets/bird.png'),
};

const getProgressIcon = (current: number, target: number) => {
  if (current <= 0) return "circle-outline";
  if (current >= target) return "check-circle";
  const ratio = current / target;
  if (ratio <= 0.20) return "circle-slice-1";
  if (ratio <= 0.35) return "circle-slice-2";
  if (ratio <= 0.49) return "circle-slice-3";
  if (ratio <= 0.50) return "circle-slice-4";
  if (ratio <= 0.65) return "circle-slice-5";
  if (ratio <= 0.80) return "circle-slice-6";
  return "circle-slice-7";                   
};

const calculateHappiness = (currentHabits: Habit[]) => {
  const currentDayOfWeek = new Date().getDay();
  const activeHabits = currentHabits.filter(h => h.frequency.includes(currentDayOfWeek));

  if (activeHabits.length === 0) return 0; 
  let totalTargets = 0;
  let totalCurrents = 0;
  activeHabits.forEach(h => {
    totalTargets += h.targetCount;
    totalCurrents += h.currentCount;
  });
  return Math.round((totalCurrents / totalTargets) * 100);
};

export default function MainScreen() {
  const insets = useSafeAreaInsets();

  const [happiness, setHappiness] = useState(0); 
  const [habits, setHabits] = useState<Habit[]>([]);
  const [userKey, setUserKey] = useState<string | null>(null);
  const [petInfo, setPetInfo] = useState({ name: 'Pupil', type: 'cat' });

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [tutorialVisible, setTutorialVisible] = useState(false); 
  
  const [editPetModalVisible, setEditPetModalVisible] = useState(false);
  const [newPetName, setNewPetName] = useState('');

  const [showAllHabits, setShowAllHabits] = useState(false);
  
  const [habitName, setHabitName] = useState('');
  const [targetCount, setTargetCount] = useState(1);
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]); 

  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);

  const bounceAnim = useRef(new Animated.Value(0)).current;
  const starsOpacity = useRef(new Animated.Value(0)).current; 
  const cloudsOpacity = useRef(new Animated.Value(0)).current; 

  const currentDayOfWeek = new Date().getDay(); 

  useEffect(() => {
    bounceAnim.stopAnimation();
    starsOpacity.stopAnimation();
    cloudsOpacity.stopAnimation(); 
    
    bounceAnim.setValue(0);
    starsOpacity.setValue(0); 
    cloudsOpacity.setValue(0); 

    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -4, duration: 1500, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    ).start();

    if (happiness > 70) {
      starsOpacity.setValue(1); 
      Animated.loop(
        Animated.sequence([
          Animated.timing(starsOpacity, { toValue: 0.2, duration: 400, useNativeDriver: true }),
          Animated.timing(starsOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        ])
      ).start();
    } else if (happiness < 30) {
      Animated.timing(cloudsOpacity, { toValue: 1, duration: 500, useNativeDriver: true }).start();
    }
  }, [happiness]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const currentUserEmail = await AsyncStorage.getItem('@currentUser');
        if (!currentUserEmail) return; 
        setUserKey(currentUserEmail);

        const hasSeenTutorial = await AsyncStorage.getItem(`@tutorial_${currentUserEmail}`);
        if (!hasSeenTutorial) setTutorialVisible(true);

        const storedPet = await AsyncStorage.getItem(`@pet_${currentUserEmail}`);
        if (storedPet) setPetInfo(JSON.parse(storedPet));

        const storedHabits = await AsyncStorage.getItem(`@habits_${currentUserEmail}`);
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const lastDate = await AsyncStorage.getItem(`@lastDate_${currentUserEmail}`);

        let parsedHabits: Habit[] = [];
        if (storedHabits) {
          parsedHabits = JSON.parse(storedHabits).map((h: any) => ({
            ...h,
            targetCount: h.targetCount || 1,
            currentCount: h.currentCount || 0,
            photos: h.photos || [],
            frequency: h.frequency || [0, 1, 2, 3, 4, 5, 6]
          }));
        }

        if (lastDate !== todayStr) {
          parsedHabits = parsedHabits.map(h => ({ ...h, currentCount: 0, completed: false }));
          await AsyncStorage.setItem(`@habits_${currentUserEmail}`, JSON.stringify(parsedHabits));
          await AsyncStorage.setItem(`@lastDate_${currentUserEmail}`, todayStr);
        }

        setHabits(parsedHabits);
        setHappiness(calculateHappiness(parsedHabits));
      } catch (e) {
        console.error("Błąd wczytywania danych", e);
      }
    };
    loadData();
  }, []);

  const closeTutorial = async () => {
    setTutorialVisible(false);
    if (userKey) await AsyncStorage.setItem(`@tutorial_${userKey}`, 'true');
  };

  const updateHistory = async (currentHabits: Habit[], email: string) => {
    const today = new Date();
    const dateKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const activeHabits = currentHabits.filter(h => h.frequency.includes(today.getDay()));
    const isDayCompleted = activeHabits.length > 0 && activeHabits.every(h => h.completed);
    
    try {
      const storedHistory = await AsyncStorage.getItem(`@history_${email}`);
      const history = storedHistory ? JSON.parse(storedHistory) : {};
      
      history[dateKey] = {
        isCompleted: isDayCompleted,
        habitsSnapshot: activeHabits.map(h => ({
          id: h.id,
          name: h.name,
          completed: h.completed,
          currentCount: h.currentCount,
          targetCount: h.targetCount
        }))
      };
      
      await AsyncStorage.setItem(`@history_${email}`, JSON.stringify(history));
    } catch (e) { console.error("Błąd zapisu historii", e); }
  };

  const syncHabitsToDB = (newHabits: Habit[]) => {
    setHabits(newHabits);
    setHappiness(calculateHappiness(newHabits));
    if (userKey) {
      AsyncStorage.setItem(`@habits_${userKey}`, JSON.stringify(newHabits));
      updateHistory(newHabits, userKey);
    }
  };

  const openEditPetModal = () => {
    setNewPetName(petInfo.name);
    setEditPetModalVisible(true);
  };

  const savePetName = async () => {
    if (newPetName.trim() === '') {
      Alert.alert("Błąd", "Imię nie może być puste!");
      return;
    }
    const updatedPet = { ...petInfo, name: newPetName.trim() };
    setPetInfo(updatedPet);
    if (userKey) {
      await AsyncStorage.setItem(`@pet_${userKey}`, JSON.stringify(updatedPet));
    }
    setEditPetModalVisible(false);
  };

  const toggleDay = (dayId: number) => {
    if (selectedDays.includes(dayId)) {
      setSelectedDays(selectedDays.filter(d => d !== dayId));
    } else {
      setSelectedDays([...selectedDays, dayId].sort());
    }
  };

  const showAddModal = () => { 
    setHabitName(''); 
    setTargetCount(1); 
    setSelectedDays([0, 1, 2, 3, 4, 5, 6]); 
    setAddModalVisible(true); 
  };
  const hideAddModal = () => setAddModalVisible(false);
  
  const addHabit = () => {
    if (habitName.trim() === '') return;
    if (selectedDays.length === 0) {
      Alert.alert("Błąd", "Wybierz przynajmniej jeden dzień w tygodniu.");
      return;
    }
    const newHabit: Habit = { 
      id: Date.now().toString(), 
      name: habitName, 
      completed: false, 
      targetCount: targetCount, 
      currentCount: 0, 
      photos: [],
      frequency: selectedDays 
    };
    syncHabitsToDB([...habits, newHabit]);
    hideAddModal();
  };

  const showEditModal = () => {
    const habit = habits.find(h => h.id === selectedHabitId);
    if (habit) { 
      setHabitName(habit.name); 
      setTargetCount(habit.targetCount); 
      setSelectedDays(habit.frequency); 
      setEditingHabitId(selectedHabitId); 
      setSelectedHabitId(null); 
      setEditModalVisible(true); 
    }
  };
  const hideEditModal = () => { setEditModalVisible(false); setSelectedHabitId(editingHabitId); setEditingHabitId(null); };

  const saveEditedHabit = () => {
    if (habitName.trim() === '' || !editingHabitId) return;
    if (selectedDays.length === 0) {
      Alert.alert("Błąd", "Wybierz przynajmniej jeden dzień.");
      return;
    }
    const updatedHabits = habits.map(h => {
      if (h.id === editingHabitId) {
        let newCurrent = h.currentCount;
        let newCompleted = h.currentCount >= targetCount;
        return { ...h, name: habitName, targetCount: targetCount, currentCount: newCurrent, completed: newCompleted, frequency: selectedDays };
      }
      return h;
    });
    syncHabitsToDB(updatedHabits);
    setEditModalVisible(false);
    setSelectedHabitId(editingHabitId); 
    setEditingHabitId(null);
  };

  const confirmDelete = () => {
    Alert.alert("Usuwanie nawyku", "Czy na pewno chcesz usunąć ten nawyk?", [
        { text: "Anuluj", style: "cancel" },
        { text: "Usuń", style: "destructive", onPress: () => { syncHabitsToDB(habits.filter(h => h.id !== selectedHabitId)); setSelectedHabitId(null); } }
      ]
    );
  };

  const addHabitProgress = (id: string, newPhotoUri: string | null) => {
    const updatedHabits = habits.map(h => {
      if (h.id === id) {
        let newCurrentCount = h.currentCount + 1;
        let newPhotos = [...h.photos]; 
        if (newPhotoUri) newPhotos.push(newPhotoUri);
        return { ...h, currentCount: Math.min(newCurrentCount, h.targetCount), completed: newCurrentCount >= h.targetCount, photos: newPhotos };
      }
      return h;
    });
    syncHabitsToDB(updatedHabits);
  };

  const undoHabitProgress = (id: string) => {
    Alert.alert("Cofnij postęp", "Czy na pewno chcesz anulować ostatnie kliknięcie?", [
        { text: "Nie", style: "cancel" },
        { text: "Tak, cofnij", onPress: () => {
            const updatedHabits = habits.map(h => {
              if (h.id === id && h.currentCount > 0) {
                const newCurrentCount = h.currentCount - 1;
                const newPhotos = [...h.photos];
                if (newPhotos.length > 0) newPhotos.pop(); 
                return { ...h, currentCount: newCurrentCount, completed: false, photos: newPhotos };
              }
              return h;
            });
            syncHabitsToDB(updatedHabits);
        }}
      ]
    );
  };

  const handleHabitPress = (id: string) => {
    const habit = habits.find(h => h.id === id);
    if (!habit) return;
    if (habit.completed) { undoHabitProgress(id); } else {
      Alert.alert("Udokumentuj swój nawyk!", "Zrób zdjęcie, aby udowodnić swój postęp.", [
          { text: "Pomiń", style: "cancel", onPress: () => addHabitProgress(id, null) },
          { text: "Zrób zdjęcie", onPress: () => openCamera(id) }
        ]
      );
    }
  };

  const openCamera = async (id: string) => {
    const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
    if (permissionResult.granted === false) { Alert.alert("Odmowa dostępu", "Aplikacja potrzebuje dostępu do aparatu."); addHabitProgress(id, null); return; }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.5, });
    if (!result.canceled) { addHabitProgress(id, result.assets[0].uri); } else { addHabitProgress(id, null); }
  };

  const selectedHabit = habits.find(h => h.id === selectedHabitId);

  const displayedHabits = showAllHabits 
    ? habits 
    : habits.filter(h => h.frequency.includes(currentDayOfWeek));

  return (
    <View style={styles.container}>
      <Surface style={[styles.petSection, { paddingTop: insets.top + 20 }]} elevation={1}>
        
        <View style={styles.petNameContainer}>
          <Text variant="headlineSmall" style={styles.headerTitle}>{petInfo.name}</Text>
          <IconButton 
            icon="pencil-outline" 
            size={20} 
            iconColor="#6750A4" 
            onPress={openEditPetModal} 
            style={styles.editNameIcon} 
          />
        </View>
        
        <View style={styles.petSceneContainer}>
          {happiness > 70 && (
            <Animated.View style={[styles.effectsOverlay, { opacity: starsOpacity, zIndex: 15 }]}>
              <Image source={require('../../assets/star.png')} style={[styles.starIcon, { top: 10, left: 20 }]} />
              <Image source={require('../../assets/star.png')} style={[styles.starIcon, { top: 50, right: 10, width: 30, height: 30 }]} />
              <Image source={require('../../assets/star.png')} style={[styles.starIcon, { bottom: 20, left: 50, width: 25, height: 25 }]} />
            </Animated.View>
          )}

          {happiness < 30 && (
            <Animated.View style={[styles.effectsOverlay, { opacity: cloudsOpacity, zIndex: 15 }]}>
              <Image source={require('../../assets/cloud.png')} style={[styles.cloudIcon, { top: -10, left: 40 }]} />
              <Image source={require('../../assets/cloud.png')} style={[styles.cloudIcon, { top: 20, right: 30, width: 70, height: 50 }]} />
            </Animated.View>
          )}

          <Animated.View style={[styles.petContainer, { transform: [{ translateY: bounceAnim }] }]}>
            <Image source={PET_IMAGES[petInfo.type] || PET_IMAGES['cat']} style={styles.petImage} resizeMode="contain" />
          </Animated.View>
        </View>

        <View style={styles.statusContainer}>
          <Text variant="labelLarge">szczęście</Text>
          <ProgressBar progress={happiness / 100} color="#FF4081" style={styles.progressBar} />
        </View>
      </Surface>

      <View style={styles.habitsSection}>
        <View style={styles.sectionHeader}>
          <Text variant="titleLarge" style={styles.sectionTitle}>Nawyki</Text>
          <View style={styles.headerActions}>
            <IconButton 
              icon={showAllHabits ? "eye-off-outline" : "eye-outline"} 
              iconColor="#6750A4" 
              size={24} 
              onPress={() => setShowAllHabits(!showAllHabits)} 
            />
            <IconButton icon="plus" iconColor="white" containerColor="#6750A4" size={20} onPress={showAddModal} />
          </View>
        </View>
        
        <FlatList
          data={displayedHabits}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <Text style={styles.emptyListText}>Dzisiaj Twój pupil ma wolne! 🏖️{"\n"}Nie masz zaplanowanych żadnych nawyków.</Text>
          }
          renderItem={({ item }) => {
            const isTodayActive = item.frequency.includes(currentDayOfWeek);

            return (
              <Card style={[styles.habitCard, !isTodayActive && { opacity: 0.6 }]} onPress={() => setSelectedHabitId(item.id)}>
                <Card.Content style={styles.cardContent}>
                  <View style={styles.textContainer}>
                    <Text variant="bodyLarge" style={item.completed && styles.completedText}>{item.name}</Text>
                    {isTodayActive ? (
                      item.targetCount > 1 && <Text variant="bodySmall" style={styles.progressText}>Postęp: {item.currentCount} / {item.targetCount}</Text>
                    ) : (
                      <Text variant="bodySmall" style={{color: '#888', marginTop: 4, fontStyle: 'italic'}}>Zaplanowane na inne dni</Text>
                    )}
                  </View>
                  <View style={styles.actionContainer}>
                    {isTodayActive && item.targetCount > 1 && item.currentCount > 0 && !item.completed && (
                      <IconButton icon="undo" iconColor="#FF9800" size={24} onPress={() => undoHabitProgress(item.id)} style={styles.undoButton} />
                    )}
                    <IconButton
                      icon={getProgressIcon(item.currentCount, item.targetCount)}
                      iconColor={!isTodayActive ? "#d1d1d1" : (item.completed ? "#4CAF50" : (item.currentCount > 0 ? "#6750A4" : "#757575"))}
                      size={32}
                      disabled={!isTodayActive}
                      onPress={() => handleHabitPress(item.id)}
                      style={styles.mainActionButton}
                    />
                  </View>
                </Card.Content>
              </Card>
            );
          }}
        />
      </View>

      <Portal>
        <Modal visible={tutorialVisible} onDismiss={closeTutorial} contentContainerStyle={styles.modalContainer}>
          <Text variant="headlineSmall" style={{marginBottom: 10, fontWeight: 'bold', color: '#6750A4'}}>Witaj w HabitPupil!</Text>
          <Text variant="bodyLarge" style={{marginBottom: 20, color: '#333'}}>Oto jak możesz śledzić swoje nawyki i dbać o swojego wirtualnego pupila:</Text>
          <View style={styles.tutorialItem}><Text style={styles.tutorialIcon}>➕</Text><Text style={styles.tutorialText}><Text style={{fontWeight: 'bold'}}>Dodawaj nawyki:</Text> Kliknij plusik, aby dodać nowy nawyk i wybrać w jakie dni obowiązuje.</Text></View>
          <View style={styles.tutorialItem}><Text style={styles.tutorialIcon}>✅</Text><Text style={styles.tutorialText}><Text style={{fontWeight: 'bold'}}>Odznaczaj postępy:</Text> Kliknij w kółko, aby zaliczyć nawyk w dany dzień.</Text></View>
          <View style={styles.tutorialItem}><Text style={styles.tutorialIcon}>📸</Text><Text style={styles.tutorialText}><Text style={{fontWeight: 'bold'}}>Dostosuj nawyk:</Text> Kliknij w nawyk, aby go edytować i zobaczyć galerię zdjęć.</Text></View>
          <View style={styles.tutorialItem}><Text style={styles.tutorialIcon}>💖</Text><Text style={styles.tutorialText}><Text style={{fontWeight: 'bold'}}>Zwiększaj szczęście:</Text> Twój pupil jest zadowolony, gdy wykonujesz dzisiejsze zadania.</Text></View>
          <View style={styles.tutorialItem}><Text style={styles.tutorialIcon}>⚙</Text><Text style={styles.tutorialText}><Text style={{fontWeight: 'bold'}}>Potrzebujesz pomocy?</Text> Sprawdź sekcję pomocy w ustawieniach.</Text></View>
          <Button mode="contained" onPress={closeTutorial} style={{marginTop: 25, borderRadius: 10}}>Zaczynamy!</Button>
        </Modal>

        <Modal visible={editPetModalVisible} onDismiss={() => setEditPetModalVisible(false)} contentContainerStyle={styles.modalContainer}>
          <Text variant="headlineSmall" style={{marginBottom: 20, fontWeight: 'bold'}}>Zmień imię pupila</Text>
          <TextInput 
            label="Nowe imię" 
            value={newPetName} 
            onChangeText={setNewPetName} 
            mode="outlined" 
            style={{marginBottom: 20}} 
            maxLength={20}
          />
          <Button mode="contained" onPress={savePetName} style={{borderRadius: 10}}>Zapisz imię</Button>
          <Button mode="text" onPress={() => setEditPetModalVisible(false)} style={{marginTop: 5}}>Anuluj</Button>
        </Modal>

        <Modal visible={addModalVisible} onDismiss={hideAddModal} contentContainerStyle={styles.modalContainer}>
          <Text variant="headlineSmall" style={{marginBottom: 20, fontWeight: 'bold'}}>Dodanie nawyku</Text>
          <TextInput label="Nazwa nawyku" value={habitName} onChangeText={setHabitName} mode="outlined" style={{marginBottom: 15}} />
          <Text variant="bodyMedium" style={styles.sectionLabel}>Częstotliwość w tygodniu:</Text>
          <View style={styles.daysRow}>
            {WEEK_DAYS.map(day => (
              <TouchableOpacity key={day.id} style={[styles.dayCircle, selectedDays.includes(day.id) && styles.dayCircleSelected]} onPress={() => toggleDay(day.id)}>
                <Text style={[styles.dayText, selectedDays.includes(day.id) && styles.dayTextSelected]}>{day.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text variant="bodyLarge" style={{marginTop: 15, textAlign: 'center'}}>Ile razy dziennie?</Text>
          <View style={styles.counterRow}>
            <IconButton icon="minus" mode="contained-tonal" onPress={() => setTargetCount(Math.max(1, targetCount - 1))} />
            <Text variant="headlineMedium" style={styles.counterText}>{targetCount}</Text>
            <IconButton icon="plus" mode="contained-tonal" onPress={() => setTargetCount(targetCount + 1)} />
          </View>
          <Button mode="contained" onPress={addHabit} style={{marginTop: 20}}>Zapisz nawyk</Button>
        </Modal>

        <Modal visible={editModalVisible} onDismiss={hideEditModal} contentContainerStyle={styles.modalContainer}>
          <Text variant="headlineSmall" style={{marginBottom: 20, fontWeight: 'bold'}}>Edycja nawyku</Text>
          <TextInput label="Nazwa nawyku" value={habitName} onChangeText={setHabitName} mode="outlined" style={{marginBottom: 15}} />
          <Text variant="bodyMedium" style={styles.sectionLabel}>Częstotliwość w tygodniu:</Text>
          <View style={styles.daysRow}>
            {WEEK_DAYS.map(day => (
              <TouchableOpacity key={day.id} style={[styles.dayCircle, selectedDays.includes(day.id) && styles.dayCircleSelected]} onPress={() => toggleDay(day.id)}>
                <Text style={[styles.dayText, selectedDays.includes(day.id) && styles.dayTextSelected]}>{day.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text variant="bodyLarge" style={{marginTop: 15, textAlign: 'center'}}>Zmień częstotliwość</Text>
          <View style={styles.counterRow}>
            <IconButton icon="minus" mode="contained-tonal" onPress={() => setTargetCount(Math.max(1, targetCount - 1))} />
            <Text variant="headlineMedium" style={styles.counterText}>{targetCount}</Text>
            <IconButton icon="plus" mode="contained-tonal" onPress={() => setTargetCount(targetCount + 1)} />
          </View>
          <Button mode="contained" onPress={saveEditedHabit} style={{marginTop: 20}}>Zapisz zmiany</Button>
        </Modal>
      </Portal>

      <RNModal visible={!!selectedHabitId} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSelectedHabitId(null)}>
        {selectedHabit && (
          <View style={[styles.galleryModalContainer, { paddingTop: Platform.OS === 'android' ? insets.top + 10 : 20 }]}>
            <View style={styles.galleryHeader}>
              <IconButton icon="close" iconColor="#333" size={28} onPress={() => setSelectedHabitId(null)} />
              <View style={styles.galleryActions}>
                <IconButton icon="pencil-outline" iconColor="#6750A4" size={24} onPress={showEditModal} />
                <IconButton icon="trash-can-outline" iconColor="#d32f2f" size={24} onPress={confirmDelete} />
              </View>
            </View>
            <View style={styles.galleryInfo}>
              <Text variant="displaySmall" style={styles.galleryTitle} numberOfLines={2}>{selectedHabit.name}</Text>
              <Text variant="bodyLarge" style={styles.gallerySubtitle}>Postęp: {selectedHabit.currentCount} z {selectedHabit.targetCount} dzisiaj</Text>
            </View>
            <Surface style={styles.gallerySurface} elevation={2}>
              <Text variant="titleMedium" style={styles.gallerySectionTitle}>Twoje wspomnienia 📸</Text>
              {selectedHabit.photos.length === 0 ? (
                <View style={styles.emptyGallery}>
                  <IconButton icon="image-off-outline" size={60} iconColor="#d1d1d1" />
                  <Text variant="bodyLarge" style={{color: '#999', marginTop: 10, fontWeight: 'bold'}}>Jeszcze pusto!</Text>
                  <Text variant="bodyMedium" style={{color: '#aaa', marginTop: 5, textAlign: 'center', paddingHorizontal: 20}}>Kliknij kółeczko postępu na głównym ekranie, aby dodać tutaj pierwsze zdjęcie.</Text>
                </View>
              ) : (
                <FlatList
                  data={selectedHabit.photos}
                  keyExtractor={(item, index) => index.toString()}
                  numColumns={3}
                  renderItem={({ item }) => <Image source={{ uri: item }} style={styles.gridImage} />}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: Platform.OS === 'android' ? insets.bottom + 20 : 40 }}
                />
              )}
            </Surface>
          </View>
        )}
      </RNModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  petSection: { paddingHorizontal: 20, paddingBottom: 20, alignItems: 'center', backgroundColor: '#fff', borderBottomLeftRadius: 30, borderBottomRightRadius: 30 },
  
  // Zaktualizowane style imienia pupila
  petNameContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 5 },
  headerTitle: { fontWeight: 'bold' },
  editNameIcon: { margin: 0, marginLeft: -5 },
  
  petSceneContainer: { width: 250, height: 250, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  petContainer: { width: 250, height: 250, justifyContent: 'center', alignItems: 'center', zIndex: 10 },
  petImage: { width: '100%', height: '100%' },
  effectsOverlay: { position: 'absolute', width: '100%', height: '100%', top: 0, left: 0 },
  starIcon: { position: 'absolute', width: 50, height: 50 },
  cloudIcon: { position: 'absolute', width: 60, height: 50 },
  statusContainer: { width: '80%', marginTop: 10 },
  progressBar: { height: 12, borderRadius: 6, marginTop: 5 },
  habitsSection: { flex: 1, padding: 20 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  sectionTitle: { fontWeight: '600' },
  headerActions: { flexDirection: 'row', alignItems: 'center' }, 
  emptyListText: { textAlign: 'center', color: '#888', marginTop: 40, lineHeight: 22 },
  habitCard: { marginBottom: 10, borderRadius: 15, backgroundColor: '#fff' },
  cardContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 5 },
  textContainer: { flex: 1 },
  completedText: { textDecorationLine: 'line-through', color: '#888' },
  progressText: { color: '#6750A4', fontWeight: 'bold', marginTop: 4 },
  actionContainer: { flexDirection: 'row', alignItems: 'center' },
  undoButton: { margin: 0, marginRight: -5 },
  mainActionButton: { margin: 0 },
  modalContainer: { backgroundColor: 'white', padding: 25, margin: 20, borderRadius: 20 },
  sectionLabel: { color: '#555', marginTop: 5, marginBottom: 10, fontWeight: 'bold' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dayCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f0edf6', justifyContent: 'center', alignItems: 'center' },
  dayCircleSelected: { backgroundColor: '#6750A4' },
  dayText: { fontSize: 13, color: '#555', fontWeight: '600' },
  dayTextSelected: { color: '#fff' },
  counterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 5 },
  counterText: { marginHorizontal: 20, width: 40, textAlign: 'center' },
  tutorialItem: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, paddingRight: 20 },
  tutorialIcon: { fontSize: 24, marginRight: 15 },
  tutorialText: { fontSize: 15, color: '#444', lineHeight: 22, flexShrink: 1 },
  galleryModalContainer: { backgroundColor: '#f0f4f8', flex: 1 },
  galleryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10 },
  galleryActions: { flexDirection: 'row' },
  galleryInfo: { paddingHorizontal: 25, marginBottom: 25, marginTop: 10 },
  galleryTitle: { fontWeight: '900', color: '#333' },
  gallerySubtitle: { color: '#666', marginTop: 5, fontWeight: '500' },
  gallerySurface: { flex: 1, backgroundColor: '#fff', borderTopLeftRadius: 35, borderTopRightRadius: 35, paddingHorizontal: 20, paddingTop: 25 },
  gallerySectionTitle: { fontWeight: 'bold', color: '#333', marginBottom: 15 },
  gridImage: { width: '31%', aspectRatio: 1, margin: '1%', borderRadius: 12, backgroundColor: '#e0e0e0' },
  emptyGallery: { alignItems: 'center', justifyContent: 'center', flex: 0.8 }
});