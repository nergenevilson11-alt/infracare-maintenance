import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Intervention = {
  id: number;
  date: string;
  description: string | null;
  technicien: string | null;
  equipement_nom: string;
};

// 2026-11-15 -> 15/11/2026
const dateFr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export default function Interventions() {
  const router = useRouter();
  const db = useSQLiteContext();
  const [liste, setListe] = useState<Intervention[]>([]);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const lignes = await db.getAllAsync<Intervention>(
          `SELECT i.id, i.date, i.description, i.technicien, e.nom AS equipement_nom
           FROM interventions i
           JOIN equipements e ON e.id = i.equipement_id
           ORDER BY i.date DESC, i.id DESC`
        );
        setListe(lignes);
      })();
    }, [db])
  );

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Historique des interventions</Text>
            <Text style={s.sousTitre}>
              {liste.length} intervention{liste.length > 1 ? 's' : ''} enregistrée{liste.length > 1 ? 's' : ''}
            </Text>
          </View>
        </View>

        <FlatList
          data={liste}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ paddingBottom: 40, gap: 10 }}
          ListEmptyComponent={
            <View style={s.vide}>
              <Ionicons name="construct-outline" size={30} color="#475569" />
              <Text style={s.videTitre}>Aucune intervention enregistrée</Text>
              <Text style={s.videTexte}>
                Marquez une maintenance planifiée comme réalisée : elle apparaîtra ici.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={s.iconeBox}>
                <Ionicons name="construct-outline" size={20} color="#FB923C" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardNom}>{item.equipement_nom}</Text>
                <Text style={s.detail}>{dateFr(item.date)}</Text>
                {item.description ? <Text style={s.detail}>{item.description}</Text> : null}
                {item.technicien ? <Text style={s.detail}>Technicien : {item.technicien}</Text> : null}
              </View>
            </View>
          )}
        />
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
  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#111A2E', borderWidth: 1,
    borderColor: '#1F2B47', borderRadius: 14, padding: 14, alignItems: 'center',
  },
  iconeBox: {
    width: 42, height: 42, borderRadius: 12, backgroundColor: '#FB923C1F',
    alignItems: 'center', justifyContent: 'center',
  },
  cardNom: { color: '#F1F5F9', fontSize: 15, fontWeight: '600' },
  detail: { color: '#94A3B8', fontSize: 12, marginTop: 3 },
  vide: { alignItems: 'center', padding: 32, gap: 6 },
  videTitre: { color: '#F1F5F9', fontSize: 14, fontWeight: '600', marginTop: 6 },
  videTexte: { color: '#94A3B8', fontSize: 12, lineHeight: 18, textAlign: 'center' },
});