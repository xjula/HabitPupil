import React, { useState } from 'react';
import { View, StyleSheet, Image, TouchableOpacity, Alert } from 'react-native';
import { Text, TextInput, Button, Surface } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PET_OPTIONS = [
  { id: 'cat', label: 'Kotek', image: require('../../assets/cat.png') },
  { id: 'dog', label: 'Piesek', image: require('../../assets/dog.png') },
  { id: 'duck', label: 'Kaczka', image: require('../../assets/duck.png') },
  { id: 'bird', label: 'Ptak', image: require('../../assets/bird.png') },
];

export default function PetSetupScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [petName, setPetName] = useState('');
  const [selectedPet, setSelectedPet] = useState('cat');

  const handleFinishSetup = async () => {
    if (petName.trim().length < 2) {
      Alert.alert("Błąd", "Nadaj swojemu pupilowi imię (min. 2 znaki)!");
      return;
    }

    try {
      const email = await AsyncStorage.getItem('@currentUser');
      if (email) {
        const petData = { name: petName, type: selectedPet };
        await AsyncStorage.setItem(`@pet_${email}`, JSON.stringify(petData));
        
        navigation.replace('MainTabs'); 
      }
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 40 }]}>
      <Text variant="headlineMedium" style={styles.title}>Poznajmy się! 🐾</Text>
      <Text variant="bodyLarge" style={styles.subtitle}>Jak ma się nazywać Twój nowy towarzysz?</Text>

      <TextInput
        label="Imię pupila"
        value={petName}
        onChangeText={setPetName}
        mode="outlined"
        style={styles.input}
        placeholder="np. Puszek, Luna..."
      />

      <Text variant="titleMedium" style={styles.sectionLabel}>Wybierz postać:</Text>
      
      <View style={styles.petPicker}>
        {PET_OPTIONS.map((pet) => (
          <TouchableOpacity 
            key={pet.id} 
            onPress={() => setSelectedPet(pet.id)}
            style={[styles.petOption, selectedPet === pet.id && styles.selectedPet]}
          >
            <Image source={pet.image} style={styles.petPreview} />
            <Text>{pet.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Button 
        mode="contained" 
        onPress={handleFinishSetup} 
        style={styles.button}
        contentStyle={{ paddingVertical: 10 }}
      >
        Zaczynamy przygodę!
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa', padding: 25 },
  title: { fontWeight: 'bold', textAlign: 'center' },
  subtitle: { textAlign: 'center', marginTop: 10, color: '#666', marginBottom: 30 },
  input: { marginBottom: 30 },
  sectionLabel: { marginBottom: 15, fontWeight: 'bold' },
 petPicker: { 
    flexDirection: 'row', 
    justifyContent: 'center', 
    flexWrap: 'wrap', 
    marginBottom: 40,
    gap: 10 
  },
  petOption: { 
    padding: 10, 
    alignItems: 'center', 
    borderRadius: 20, 
    borderWidth: 2, 
    borderColor: 'transparent',
    width: '30%',
  },
  petPreview: { width: 70, height: 70, marginBottom: 10 }, 
  selectedPet: { borderColor: '#6750A4', backgroundColor: '#f0edf6' },
  button: { borderRadius: 15, marginTop: 'auto', marginBottom: 20 }
});