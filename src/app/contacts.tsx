import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ContactItem = { id: string; name: string; phone?: string };

export default function ContactsScreen() {
  const router = useRouter();
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [recherche, setRecherche] = useState('');
  const [message, setMessage] = useState('Chargement des contacts...');

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Contacts.requestPermissionsAsync();
        if (status !== 'granted') {
          setMessage("Permission d'accès aux contacts refusée dans les réglages.");
          return;
        }

        const { data } = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.PhoneNumbers],
          sort: Contacts.SortTypes.FirstName,
        });

        if (data && data.length > 0) {
          const liste: ContactItem[] = data
            .filter((c) => !!c.name)
            .map((c) => ({
              id: c.id ?? Math.random().toString(),
              name: c.name,
              phone: c.phoneNumbers?.[0]?.number,
            }));
          setContacts(liste);
        } else {
          setMessage("Aucun contact trouvé sur cet appareil.");
        }
      } catch (e) {
        setMessage("Erreur lors de la lecture des contacts.");
      }
    })();
  }, []);

  const filtres = contacts.filter((c) => c.name.toLowerCase().includes(recherche.toLowerCase()));

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Annuaire</Text>
            <Text style={s.sousTitre}>Affecter un contact à une intervention</Text>
          </View>
        </View>

        <TextInput
          style={s.input}
          value={recherche}
          onChangeText={setRecherche}
          placeholder="Rechercher un contact..."
          placeholderTextColor="#475569"
        />

        <FlatList
          data={filtres}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ gap: 8, paddingBottom: 20 }}
          ListEmptyComponent={<Text style={s.vide}>{message}</Text>}
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={s.avatar}>
                <Text style={s.avatarTexte}>{item.name[0]?.toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.cardNom}>{item.name}</Text>
                <Text style={s.detail}>{item.phone || 'Pas de numéro'}</Text>
              </View>
              <TouchableOpacity style={s.btnAction} onPress={() => alert(`Contact sélectionné : ${item.name}`)}>
                <Ionicons name="call-outline" size={18} color="#2DD4BF" />
              </TouchableOpacity>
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  btnRond: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#111A2E',
    borderWidth: 1, borderColor: '#1F2B47', alignItems: 'center', justifyContent: 'center',
  },
  titre: { color: '#F1F5F9', fontSize: 18, fontWeight: '700' },
  sousTitre: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  input: {
    backgroundColor: '#111A2E', borderWidth: 1, borderColor: '#1F2B47', borderRadius: 10,
    color: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginBottom: 16,
  },
  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#111A2E', borderWidth: 1,
    borderColor: '#1F2B47', borderRadius: 12, padding: 12, alignItems: 'center',
  },
  avatar: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: '#2DD4BF1F',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTexte: { color: '#2DD4BF', fontSize: 13, fontWeight: '700' },
  cardNom: { color: '#F1F5F9', fontSize: 14, fontWeight: '600' },
  detail: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  btnAction: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
  },
  vide: { color: '#94A3B8', fontSize: 12, textAlign: 'center', marginTop: 32 },
});