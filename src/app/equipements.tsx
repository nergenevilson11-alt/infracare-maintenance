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

type Equipement = {
  id: number;
  nom: string;
  type: string;
  adresse_ip: string | null;
  localisation: string | null;
  date_installation: string | null;
};

type Formulaire = {
  nom: string;
  type: string;
  adresse_ip: string;
  localisation: string;
  date_installation: string;
};

const TYPES = ['Routeur', 'Switch', 'PC', 'Serveur'];

const ICONES: Record<string, keyof typeof Ionicons.glyphMap> = {
  Routeur: 'git-network-outline',
  Switch: 'swap-horizontal-outline',
  PC: 'desktop-outline',
  Serveur: 'server-outline',
};

const aujourdhui = () => new Date().toISOString().slice(0, 10);

const formVide = (): Formulaire => ({
  nom: '',
  type: 'Routeur',
  adresse_ip: '',
  localisation: '',
  date_installation: aujourdhui(),
});

export default function Equipements() {
  const router = useRouter();
  const db = useSQLiteContext();

  const [liste, setListe] = useState<Equipement[]>([]);
  const [formVisible, setFormVisible] = useState(false);
  const [editionId, setEditionId] = useState<number | null>(null);
  const [form, setForm] = useState<Formulaire>(formVide());
  const [erreur, setErreur] = useState('');
  const [aSupprimer, setASupprimer] = useState<Equipement | null>(null);

  const charger = useCallback(async () => {
    try {
      const lignes = await db.getAllAsync<Equipement>(
        'SELECT id, nom, type, adresse_ip, localisation, date_installation FROM equipements ORDER BY nom COLLATE NOCASE'
      );
      setListe(lignes);
    } catch (e) {
      console.warn("Erreur lors du chargement des équipements :", e);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger])
  );

  const ouvrirAjout = () => {
    setEditionId(null);
    setForm(formVide());
    setErreur('');
    setFormVisible(true);
  };

  const ouvrirEdition = (e: Equipement) => {
    setEditionId(e.id);
    setForm({
      nom: e.nom,
      type: e.type,
      adresse_ip: e.adresse_ip ?? '',
      localisation: e.localisation ?? '',
      date_installation: e.date_installation ?? '',
    });
    setErreur('');
    setFormVisible(true);
  };

  const enregistrer = async () => {
    const nom = form.nom.trim();
    const date = form.date_installation.trim();

    if (!nom) return setErreur("Le nom de l'équipement est obligatoire.");
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date))
      return setErreur("La date doit être au format AAAA-MM-JJ (ex. 2026-10-28).");

    const valeurs = [
      nom,
      form.type,
      form.adresse_ip.trim() || null,
      form.localisation.trim() || null,
      date || null,
    ];

    try {
      if (editionId === null) {
        await db.runAsync(
          'INSERT INTO equipements (nom, type, adresse_ip, localisation, date_installation) VALUES (?, ?, ?, ?, ?)',
          valeurs
        );
      } else {
        await db.runAsync(
          'UPDATE equipements SET nom = ?, type = ?, adresse_ip = ?, localisation = ?, date_installation = ? WHERE id = ?',
          [...valeurs, editionId]
        );
      }
      setFormVisible(false);
      await charger();
    } catch (e) {
      setErreur("Échec de l'enregistrement : " + String(e));
    }
  };

  const confirmerSuppression = async () => {
    if (!aSupprimer) return;
    try {
      await db.runAsync('DELETE FROM equipements WHERE id = ?', [aSupprimer.id]);
      setASupprimer(null);
      await charger();
    } catch (e) {
      console.warn("Erreur lors de la suppression :", e);
    }
  };

  const maj = (champ: keyof Formulaire, valeur: string) =>
    setForm((f) => ({ ...f, [champ]: valeur }));

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Inventaire des équipements</Text>
            <Text style={s.sousTitre}>
              {liste.length} équipement{liste.length > 1 ? 's' : ''} référencé{liste.length > 1 ? 's' : ''}
            </Text>
          </View>
          <TouchableOpacity style={s.btnAjout} onPress={ouvrirAjout} activeOpacity={0.85}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={s.btnAjoutTexte}>Ajouter</Text>
          </TouchableOpacity>
        </View>

        {/* Liste */}
        <FlatList
          data={liste}
          keyExtractor={(e) => String(e.id)}
          contentContainerStyle={{ paddingBottom: 40, gap: 10 }}
          ListEmptyComponent={
            <View style={s.vide}>
              <Ionicons name="hardware-chip-outline" size={30} color="#475569" />
              <Text style={s.videTitre}>Aucun équipement enregistré</Text>
              <Text style={s.videTexte}>
                Ajoutez votre premier routeur, switch ou poste pour commencer le suivi.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={s.iconeBox}>
                <Ionicons name={ICONES[item.type] ?? 'hardware-chip-outline'} size={22} color="#38BDF8" />
              </View>
              <View style={{ flex: 1 }}>
                <View style={s.ligne}>
                  <Text style={s.cardNom}>{item.nom}</Text>
                  <View style={s.badge}>
                    <Text style={s.badgeTexte}>{item.type}</Text>
                  </View>
                </View>
                {item.adresse_ip ? <Text style={s.detail}>IP : {item.adresse_ip}</Text> : null}
                {item.localisation ? (
                  <Text style={s.detail}>
                    <Ionicons name="location-outline" size={11} color="#64748B" /> {item.localisation}
                  </Text>
                ) : null}
                {item.date_installation ? (
                  <Text style={s.detail}>Installé le {item.date_installation}</Text>
                ) : null}
              </View>
              <View style={{ gap: 8 }}>
                <TouchableOpacity style={s.btnAction} onPress={() => ouvrirEdition(item)}>
                  <Ionicons name="create-outline" size={18} color="#E2E8F0" />
                </TouchableOpacity>
                <TouchableOpacity style={s.btnAction} onPress={() => setASupprimer(item)}>
                  <Ionicons name="trash-outline" size={18} color="#F87171" />
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      </View>

      {/* Formulaire ajout / modification */}
      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <KeyboardAvoidingView
          style={s.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={s.modal}>
            <Text style={s.modalTitre}>
              {editionId === null ? 'Nouvel équipement' : "Modifier l'équipement"}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={s.label}>Nom *</Text>
              <TextInput
                style={s.input}
                value={form.nom}
                onChangeText={(t) => maj('nom', t)}
                placeholder="ex. Cisco-R01"
                placeholderTextColor="#475569"
              />

              <Text style={s.label}>Type</Text>
              <View style={s.chips}>
                {TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => maj('type', t)}
                    style={[s.chip, form.type === t && s.chipActif]}
                  >
                    <Text style={[s.chipTexte, form.type === t && s.chipTexteActif]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Adresse IP</Text>
              <TextInput
                style={s.input}
                value={form.adresse_ip}
                onChangeText={(t) => maj('adresse_ip', t)}
                placeholder="ex. 192.168.1.1"
                placeholderTextColor="#475569"
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
              />

              <Text style={s.label}>Localisation</Text>
              <TextInput
                style={s.input}
                value={form.localisation}
                onChangeText={(t) => maj('localisation', t)}
                placeholder="ex. Salle Serveur A"
                placeholderTextColor="#475569"
              />

              <Text style={s.label}>Date d'installation (AAAA-MM-JJ)</Text>
              <TextInput
                style={s.input}
                value={form.date_installation}
                onChangeText={(t) => maj('date_installation', t)}
                placeholder="2026-10-28"
                placeholderTextColor="#475569"
                autoCapitalize="none"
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

      {/* Confirmation de suppression */}
      <Modal visible={!!aSupprimer} transparent animationType="fade" onRequestClose={() => setASupprimer(null)}>
        <View style={[s.overlay, { justifyContent: 'center', padding: 24 }]}>
          <View style={[s.modal, { borderRadius: 16 }]}>
            <Text style={s.modalTitre}>Supprimer cet équipement ?</Text>
            <Text style={s.videTexte}>
              « {aSupprimer?.nom} » sera retiré du parc, ainsi que ses interventions et maintenances planifiées. Cette action est irréversible.
            </Text>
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

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  btnRond: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#111A2E',
    borderWidth: 1, borderColor: '#1F2B47', alignItems: 'center', justifyContent: 'center',
  },
  titre: { color: '#F1F5F9', fontSize: 18, fontWeight: '700' },
  sousTitre: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  btnAjout: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#2563EB',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
  },
  btnAjoutTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#111A2E', borderWidth: 1,
    borderColor: '#1F2B47', borderRadius: 14, padding: 14, alignItems: 'center',
  },
  iconeBox: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: '#38BDF81F',
    alignItems: 'center', justifyContent: 'center',
  },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardNom: { color: '#F1F5F9', fontSize: 15, fontWeight: '600' },
  badge: { backgroundColor: '#1E293B', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeTexte: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  detail: { color: '#94A3B8', fontSize: 12, marginTop: 3 },
  btnAction: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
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