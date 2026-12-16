import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Import sécurisé de expo-contacts (évite le crash sur le web ou si non disponible)
let Contacts: typeof import('expo-contacts') | null = null;
try {
  Contacts = require('expo-contacts');
} catch {
  Contacts = null;
}

type Technicien = {
  id: number;
  nom: string;
  specialite: string | null;
  telephone: string | null;
};

type ContactTel = { cle: string; nom: string; telephone: string };
type Formulaire = { nom: string; specialite: string; telephone: string };

const SPECIALITES = ['Réseau', 'Matériel', 'Logiciel', 'Sécurité'];
const formVide = (): Formulaire => ({ nom: '', specialite: 'Réseau', telephone: '' });

const initiales = (nom: string) =>
  nom
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0].toUpperCase())
    .join('');

export default function Techniciens() {
  const router = useRouter();
  const db = useSQLiteContext();

  const [liste, setListe] = useState<Technicien[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [form, setForm] = useState<Formulaire>(formVide());
  const [erreur, setErreur] = useState('');
  const [aSupprimer, setASupprimer] = useState<Technicien | null>(null);

  const [importVisible, setImportVisible] = useState(false);
  const [contacts, setContacts] = useState<ContactTel[]>([]);
  const [recherche, setRecherche] = useState('');
  const [messageContacts, setMessageContacts] = useState('');

  const charger = useCallback(async () => {
    try {
      const lignes = await db.getAllAsync<Technicien>(
        'SELECT id, nom, specialite, telephone FROM techniciens ORDER BY nom COLLATE NOCASE'
      );
      setListe(lignes);
    } catch (e) {
      console.warn("Erreur chargement techniciens :", e);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger])
  );

  const ouvrirAjout = () => {
    setForm(formVide());
    setErreur('');
    setFormVisible(true);
  };

  const enregistrer = async () => {
    const nom = form.nom.trim();
    if (!nom) return setErreur('Le nom du technicien est obligatoire.');
    try {
      await db.runAsync(
        'INSERT INTO techniciens (nom, specialite, telephone) VALUES (?, ?, ?)',
        [nom, form.specialite, form.telephone.trim() || null]
      );
      setFormVisible(false);
      await charger();
    } catch (e) {
      setErreur("Échec de l'enregistrement : " + String(e));
    }
  };

  const confirmerSuppression = async () => {
    if (!aSupprimer) return;
    try {
      await db.runAsync('DELETE FROM techniciens WHERE id = ?', [aSupprimer.id]);
      setASupprimer(null);
      await charger();
    } catch (e) {
      console.warn("Erreur suppression :", e);
    }
  };

  // --- Import sécurisé depuis les contacts du téléphone ---
  const ouvrirImport = async () => {
    setMessageContacts('');
    setRecherche('');
    setContacts([]);
    setImportVisible(true);

    if (!Contacts || Platform.OS === 'web') {
      setMessageContacts("L'import des contacts n'est pas disponible sur le web ou sur cet appareil.");
      return;
    }

    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setMessageContacts("Permission refusée : autorisez l'accès aux contacts dans les réglages du téléphone.");
        return;
      }
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });
      const resultat: ContactTel[] = data
        .filter((c) => !!c.name)
        .map((c, i) => ({
          cle: `${c.id ?? 'c'}-${i}`,
          nom: c.name as string,
          telephone: c.phoneNumbers?.[0]?.number ?? '',
        }));
      setContacts(resultat);
      if (resultat.length === 0) setMessageContacts('Aucun contact trouvé sur ce téléphone.');
    } catch {
      setMessageContacts("Impossible de lire les contacts sur cet appareil.");
    }
  };

  const choisirContact = (c: ContactTel) => {
    setImportVisible(false);
    setForm({ nom: c.nom, specialite: 'Réseau', telephone: c.telephone });
    setErreur('');
    setTimeout(() => setFormVisible(true), 250);
  };

  const contactsFiltres = contacts
    .filter((c) => c.nom.toLowerCase().includes(recherche.trim().toLowerCase()))
    .slice(0, 200);

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Équipe de maintenance</Text>
            <Text style={s.sousTitre}>
              {liste.length} technicien{liste.length > 1 ? 's' : ''} enregistré{liste.length > 1 ? 's' : ''}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View style={s.actions}>
          <TouchableOpacity style={s.btnAjout} onPress={ouvrirAjout} activeOpacity={0.85}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={s.btnAjoutTexte}>Nouveau technicien</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.btnContacts} onPress={ouvrirImport} activeOpacity={0.85}>
            <Ionicons name="call-outline" size={18} color="#E2E8F0" />
            <Text style={s.btnContactsTexte}>Importer un contact</Text>
          </TouchableOpacity>
        </View>

        {/* Liste */}
        <FlatList
          data={liste}
          keyExtractor={(t) => String(t.id)}
          contentContainerStyle={{ paddingBottom: 40, gap: 10 }}
          ListEmptyComponent={
            <View style={s.vide}>
              <Ionicons name="people-outline" size={30} color="#475569" />
              <Text style={s.videTitre}>Aucun technicien enregistré</Text>
              <Text style={s.videTexte}>
                Ajoutez un technicien ou importez-le depuis les contacts de votre téléphone.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={s.avatar}>
                <Text style={s.avatarTexte}>{initiales(item.nom)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={s.ligne}>
                  <Text style={s.cardNom}>{item.nom}</Text>
                  {item.specialite ? (
                    <View style={s.badge}>
                      <Text style={s.badgeTexte}>{item.specialite}</Text>
                    </View>
                  ) : null}
                </View>
                {item.telephone ? <Text style={s.detail}>Tél. : {item.telephone}</Text> : null}
              </View>
              <TouchableOpacity style={s.btnAction} onPress={() => setASupprimer(item)}>
                <Ionicons name="trash-outline" size={18} color="#F87171" />
              </TouchableOpacity>
            </View>
          )}
        />
      </View>

      {/* Formulaire d'ajout */}
      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.modal}>
            <Text style={s.modalTitre}>Nouveau technicien</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={s.label}>Nom complet *</Text>
              <TextInput
                style={s.input}
                value={form.nom}
                onChangeText={(t) => setForm((f) => ({ ...f, nom: t }))}
                placeholder="ex. Jean Mukendi"
                placeholderTextColor="#475569"
              />

              <Text style={s.label}>Spécialité</Text>
              <View style={s.chips}>
                {SPECIALITES.map((sp) => (
                  <TouchableOpacity
                    key={sp}
                    onPress={() => setForm((f) => ({ ...f, specialite: sp }))}
                    style={[s.chip, form.specialite === sp && s.chipActif]}
                  >
                    <Text style={[s.chipTexte, form.specialite === sp && s.chipTexteActif]}>{sp}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Téléphone</Text>
              <TextInput
                style={s.input}
                value={form.telephone}
                onChangeText={(t) => setForm((f) => ({ ...f, telephone: t }))}
                placeholder="ex. +243 8X XXX XXXX"
                placeholderTextColor="#475569"
                keyboardType="phone-pad"
              />

              {erreur ? <Text style={s.erreur}>{erreur}</Text> : null}
            </ScrollView>
            <View style={s.modalActions}>
              <TouchableOpacity style={s.btnSecondaire} onPress={() => setFormVisible(false)}>
                <Text style={s.btnSecondaireTexte}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.btnPrimaire} onPress={enregistrer}>
                <Text style={s.btnPrimaireTexte}>Enregistrer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Import des contacts */}
      <Modal visible={importVisible} transparent animationType="slide" onRequestClose={() => setImportVisible(false)}>
        <View style={s.overlay}>
          <View style={[s.modal, { height: '80%' }]}>
            <View style={s.ligne}>
              <Text style={[s.modalTitre, { flex: 1 }]}>Choisir un contact</Text>
              <TouchableOpacity onPress={() => setImportVisible(false)}>
                <Ionicons name="close" size={22} color="#94A3B8" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={s.input}
              value={recherche}
              onChangeText={setRecherche}
              placeholder="Rechercher un nom…"
              placeholderTextColor="#475569"
            />
            {messageContacts ? <Text style={s.videTexte}>{messageContacts}</Text> : null}
            <FlatList
              data={contactsFiltres}
              keyExtractor={(c) => c.cle}
              contentContainerStyle={{ gap: 8, paddingBottom: 20 }}
              renderItem={({ item }) => (
                <TouchableOpacity style={s.contact} onPress={() => choisirContact(item)} activeOpacity={0.8}>
                  <View style={s.avatarPetit}>
                    <Text style={s.avatarTexte}>{initiales(item.nom)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.cardNom}>{item.nom}</Text>
                    <Text style={s.detail}>{item.telephone || 'Pas de numéro'}</Text>
                  </View>
                  <Ionicons name="add-circle-outline" size={20} color="#38BDF8" />
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Confirmation de suppression */}
      <Modal visible={!!aSupprimer} transparent animationType="fade" onRequestClose={() => setASupprimer(null)}>
        <View style={[s.overlay, { justifyContent: 'center', padding: 24 }]}>
          <View style={[s.modal, { borderRadius: 16 }]}>
            <Text style={s.modalTitre}>Supprimer ce technicien ?</Text>
            <Text style={s.videTexte}>« {aSupprimer?.nom} » sera retiré de l'équipe.</Text>
            <View style={s.modalActions}>
              <TouchableOpacity style={s.btnSecondaire} onPress={() => setASupprimer(null)}>
                <Text style={s.btnSecondaireTexte}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btnPrimaire, { backgroundColor: '#DC2626' }]} onPress={confirmerSuppression}>
                <Text style={s.btnPrimaireTexte}>Supprimer</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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

  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  btnAjout: {
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#2563EB',
    paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10,
  },
  btnAjoutTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  btnContacts: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#334155',
    paddingHorizontal: 14, paddingVertical: 11, borderRadius: 10,
  },
  btnContactsTexte: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },

  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#111A2E', borderWidth: 1,
    borderColor: '#1F2B47', borderRadius: 14, padding: 14, alignItems: 'center',
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#34D3991F',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarPetit: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: '#38BDF81F',
    alignItems: 'center', justifyContent: 'center',
  },
  avatarTexte: { color: '#F1F5F9', fontSize: 13, fontWeight: '700' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardNom: { color: '#F1F5F9', fontSize: 15, fontWeight: '600' },
  badge: { backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeTexte: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  detail: { color: '#94A3B8', fontSize: 12, marginTop: 3 },
  btnAction: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
  },
  contact: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#0B1220',
    borderWidth: 1, borderColor: '#1F2B47', borderRadius: 12, padding: 12,
  },

  vide: { alignItems: 'center', padding: 32, gap: 6 },
  videTitre: { color: '#F1F5F9', fontSize: 14, fontWeight: '600', marginTop: 6 },
  videTexte: { color: '#94A3B8', fontSize: 12, lineHeight: 18, textAlign: 'center' },

  overlay: { flex: 1, backgroundColor: '#000000AA', justifyContent: 'flex-end' },
  modal: {
    backgroundColor: '#111A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, maxHeight: '90%', width: '100%', maxWidth: 560, alignSelf: 'center',
    borderWidth: 1, borderColor: '#1F2B47', gap: 12,
  },
  modalTitre: { color: '#F1F5F9', fontSize: 17, fontWeight: '700' },
  label: { color: '#94A3B8', fontSize: 12, marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#0B1220', borderWidth: 1, borderColor: '#1F2B47', borderRadius: 10,
    color: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
    borderColor: '#1F2B47', backgroundColor: '#0B1220',
  },
  chipActif: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipTexte: { color: '#94A3B8', fontSize: 13 },
  chipTexteActif: { color: '#FFFFFF', fontWeight: '600' },
  erreur: { color: '#F87171', fontSize: 12, marginTop: 12 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  btnPrimaire: { backgroundColor: '#2563EB', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 },
  btnPrimaireTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  btnSecondaire: {
    borderWidth: 1, borderColor: '#334155', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10,
  },
  btnSecondaireTexte: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
});