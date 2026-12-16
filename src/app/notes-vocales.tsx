import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function NotesVocalesScreen() {
  const router = useRouter();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("Appuyez sur le bouton pour enregistrer un mémo vocal d'intervention.");

  const demarrerEnregistrement = () => {
    setEnCours(true);
    setMessage("Enregistrement du rapport vocal en cours... Parlez clairement.");
  };

  const arreterEnregistrement = () => {
    setEnCours(false);
    setMessage("Mémo vocal enregistré et rattaché à l'intervention avec succès !");
  };

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Rapports vocaux</Text>
            <Text style={s.sousTitre}>Mémos audio sur l'état des équipements</Text>
          </View>
        </View>

        <View style={s.contenuBox}>
          <View style={[s.micCircle, enCours && { borderColor: '#F87171', backgroundColor: '#F871712F' }]}>
            <Ionicons name={enCours ? "mic" : "mic-outline"} size={48} color="#F87171" />
          </View>
          <Text style={s.texteInfo}>{message}</Text>

          <TouchableOpacity
            style={[s.btnAudio, enCours ? s.btnStop : s.btnRec]}
            onPress={enCours ? arreterEnregistrement : demarrerEnregistrement}
            activeOpacity={0.85}
          >
            <Ionicons name={enCours ? "stop" : "radio-button-on"} size={18} color="#FFFFFF" />
            <Text style={s.btnTexte}>{enCours ? "Arrêter l'enregistrement" : "Démarrer l'enregistrement"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1220' },
  page: { flex: 1, width: '100%', maxWidth: 960, alignSelf: 'center', padding: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  btnRond: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#111A2E',
    borderWidth: 1, borderColor: '#1F2B47', alignItems: 'center', justifyContent: 'center',
  },
  titre: { color: '#F1F5F9', fontSize: 18, fontWeight: '700' },
  sousTitre: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  contenuBox: {
    flex: 1, backgroundColor: '#111A2E', borderWidth: 1, borderColor: '#1F2B47',
    borderRadius: 16, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16,
  },
  micCircle: {
    width: 90, height: 90, borderRadius: 45, backgroundColor: '#F871711F',
    borderWidth: 1, borderColor: '#F8717155', alignItems: 'center', justifyContent: 'center',
  },
  texteInfo: { color: '#94A3B8', fontSize: 13, textAlign: 'center', maxWidth: 320, lineHeight: 20 },
  btnAudio: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20,
    paddingVertical: 12, borderRadius: 10, marginTop: 8,
  },
  btnRec: { backgroundColor: '#2563EB' },
  btnStop: { backgroundColor: '#DC2626' },
  btnTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});