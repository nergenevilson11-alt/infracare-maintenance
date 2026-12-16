import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import {
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    SectionList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Planif = {
  id: number;
  equipement_id: number;
  date: string;
  type: string;
  commentaire: string | null;
  equipement_nom: string;
  localisation: string | null;
};

type EquipementLite = { id: number; nom: string; type: string };

type Formulaire = {
  equipement_id: number | null;
  date: string;
  type: 'Préventive' | 'Curative';
  commentaire: string;
};

type Confirmation = {
  titre: string;
  texte: string;
  bouton: string;
  couleur: string;
  action: () => Promise<void>;
};

type Filtre = 'avenir' | 'retard' | 'toutes';

const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];
const JOURS_ABR = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];

const pad = (n: number) => String(n).padStart(2, '0');
const formatISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const aujourdhui = () => formatISO(new Date());
const dansJours = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return formatISO(d);
};

const dateValide = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};

const titreMois = (s: string) => {
  const [y, m] = s.split('-').map(Number);
  const nom = MOIS[m - 1];
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${y}`;
};

const ecartJours = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  const cible = new Date(y, m - 1, d).getTime();
  const t = new Date();
  const base = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((cible - base) / 86400000);
};

const jourSemaine = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return JOURS_ABR[new Date(y, m - 1, d).getDay()];
};

function statut(s: string): { texte: string; couleur: string } {
  const e = ecartJours(s);
  if (e < 0) return { texte: `En retard de ${-e} j`, couleur: '#F87171' };
  if (e === 0) return { texte: "Aujourd'hui", couleur: '#FBBF24' };
  if (e === 1) return { texte: 'Demain', couleur: '#38BDF8' };
  return { texte: `Dans ${e} j`, couleur: '#94A3B8' };
}

const formVide = (): Formulaire => ({
  equipement_id: null,
  date: dansJours(7),
  type: 'Préventive',
  commentaire: '',
});

export default function Planification() {
  const router = useRouter();
  const db = useSQLiteContext();

  const [liste, setListe] = useState<Planif[]>([]);
  const [equipements, setEquipements] = useState<EquipementLite[]>([]);
  const [filtre, setFiltre] = useState<Filtre>('avenir');

  const [formVisible, setFormVisible] = useState(false);
  const [editionId, setEditionId] = useState<number | null>(null);
  const [form, setForm] = useState<Formulaire>(formVide());
  const [erreur, setErreur] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const charger = useCallback(async () => {
    const lignes = await db.getAllAsync<Planif>(
      `SELECT m.id, m.equipement_id, m.date, m.type, m.commentaire,
              e.nom AS equipement_nom, e.localisation
       FROM maintenance_planifiee m
       JOIN equipements e ON e.id = m.equipement_id
       ORDER BY m.date ASC, m.id ASC`
    );
    setListe(lignes);
    const eqs = await db.getAllAsync<EquipementLite>(
      'SELECT id, nom, type FROM equipements ORDER BY nom COLLATE NOCASE'
    );
    setEquipements(eqs);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      charger();
    }, [charger])
  );

  const today = aujourdhui();
  const nbAvenir = liste.filter((p) => p.date >= today).length;
  const nbRetard = liste.filter((p) => p.date < today).length;

  const sections = useMemo(() => {
    const t = aujourdhui();
    const filtrees = liste.filter((p) =>
      filtre === 'toutes' ? true : filtre === 'avenir' ? p.date >= t : p.date < t
    );
    const groupes: { title: string; data: Planif[] }[] = [];
    for (const p of filtrees) {
      const titre = titreMois(p.date);
      const dernier = groupes[groupes.length - 1];
      if (dernier && dernier.title === titre) dernier.data.push(p);
      else groupes.push({ title: titre, data: [p] });
    }
    return groupes;
  }, [liste, filtre]);

  const ouvrirAjout = () => {
    setEditionId(null);
    setForm(formVide());
    setErreur('');
    setFormVisible(true);
  };

  const ouvrirEdition = (p: Planif) => {
    setEditionId(p.id);
    setForm({
      equipement_id: p.equipement_id,
      date: p.date,
      type: p.type === 'Curative' ? 'Curative' : 'Préventive',
      commentaire: p.commentaire ?? '',
    });
    setErreur('');
    setFormVisible(true);
  };

  const enregistrer = async () => {
    if (form.equipement_id === null) return setErreur('Choisissez un équipement.');
    const date = form.date.trim();
    if (!dateValide(date)) return setErreur('Date invalide. Format attendu : AAAA-MM-JJ (ex. 2026-11-15).');

    const valeurs = [form.equipement_id, date, form.type, form.commentaire.trim() || null];
    try {
      if (editionId === null) {
        await db.runAsync(
          'INSERT INTO maintenance_planifiee (equipement_id, date, type, commentaire) VALUES (?, ?, ?, ?)',
          valeurs
        );
      } else {
        await db.runAsync(
          'UPDATE maintenance_planifiee SET equipement_id = ?, date = ?, type = ?, commentaire = ? WHERE id = ?',
          [...valeurs, editionId]
        );
      }
      setFormVisible(false);
      await charger();
    } catch (e) {
      setErreur("Échec de l'enregistrement : " + String(e));
    }
  };

  const demanderSuppression = (p: Planif) =>
    setConfirmation({
      titre: 'Supprimer cette planification ?',
      texte: `La maintenance ${p.type.toLowerCase()} de « ${p.equipement_nom} » prévue le ${p.date} sera supprimée.`,
      bouton: 'Supprimer',
      couleur: '#DC2626',
      action: async () => {
        await db.runAsync('DELETE FROM maintenance_planifiee WHERE id = ?', [p.id]);
      },
    });

  const demanderCloture = (p: Planif) =>
    setConfirmation({
      titre: 'Marquer comme réalisée ?',
      texte: `La maintenance de « ${p.equipement_nom} » sera enregistrée dans l'historique des interventions (date du jour) et retirée du planning.`,
      bouton: 'Confirmer',
      couleur: '#16A34A',
      action: async () => {
        await db.withTransactionAsync(async () => {
          await db.runAsync(
            'INSERT INTO interventions (equipement_id, date, description, technicien) VALUES (?, ?, ?, ?)',
            [
              p.equipement_id,
              aujourdhui(),
              `Maintenance ${p.type.toLowerCase()}${p.commentaire ? ' : ' + p.commentaire : ''}`,
              null,
            ]
          );
          await db.runAsync('DELETE FROM maintenance_planifiee WHERE id = ?', [p.id]);
        });
      },
    });

  const executerConfirmation = async () => {
    if (!confirmation) return;
    try {
      await confirmation.action();
    } finally {
      setConfirmation(null);
      await charger();
    }
  };

  const FILTRES: { cle: Filtre; label: string; n: number }[] = [
    { cle: 'avenir', label: 'À venir', n: nbAvenir },
    { cle: 'retard', label: 'En retard', n: nbRetard },
    { cle: 'toutes', label: 'Toutes', n: liste.length },
  ];

  const messageVide =
    filtre === 'avenir'
      ? 'Aucune maintenance à venir'
      : filtre === 'retard'
        ? 'Aucune maintenance en retard'
        : 'Aucune maintenance planifiée';

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Planification</Text>
            <Text style={s.sousTitre}>
              {nbAvenir} à venir · {nbRetard} en retard
            </Text>
          </View>
          <TouchableOpacity style={s.btnAjout} onPress={ouvrirAjout} activeOpacity={0.85}>
            <Ionicons name="add" size={18} color="#FFFFFF" />
            <Text style={s.btnAjoutTexte}>Planifier</Text>
          </TouchableOpacity>
        </View>

        {/* Filtres */}
        <View style={s.chips}>
          {FILTRES.map((f) => (
            <TouchableOpacity
              key={f.cle}
              onPress={() => setFiltre(f.cle)}
              style={[s.chip, filtre === f.cle && s.chipActif]}
            >
              <Text style={[s.chipTexte, filtre === f.cle && s.chipTexteActif]}>
                {f.label} ({f.n})
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Agenda */}
        <SectionList
          sections={sections}
          keyExtractor={(p) => String(p.id)}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: 40 }}
          ListEmptyComponent={
            <View style={s.vide}>
              <Ionicons name="calendar-outline" size={30} color="#475569" />
              <Text style={s.videTitre}>{messageVide}</Text>
              <Text style={s.videTexte}>
                Planifiez une maintenance préventive ou curative pour un de vos équipements.
              </Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text style={s.mois}>{section.title}</Text>
          )}
          renderItem={({ item }) => {
            const st = statut(item.date);
            const curative = item.type === 'Curative';
            return (
              <View style={s.card}>
                <View style={s.dateBox}>
                  <Text style={s.dateJour}>{jourSemaine(item.date)}</Text>
                  <Text style={s.dateNum}>{item.date.slice(8)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={s.ligne}>
                    <Text style={s.cardNom}>{item.equipement_nom}</Text>
                    <View style={[s.badge, { backgroundColor: curative ? '#FB923C22' : '#38BDF822' }]}>
                      <Text style={[s.badgeTexte, { color: curative ? '#FB923C' : '#38BDF8' }]}>
                        {item.type}
                      </Text>
                    </View>
                  </View>
                  {item.localisation ? <Text style={s.detail}>{item.localisation}</Text> : null}
                  {item.commentaire ? <Text style={s.detail}>{item.commentaire}</Text> : null}
                  <Text style={[s.statut, { color: st.couleur }]}>{st.texte}</Text>
                </View>
                <View style={{ gap: 8 }}>
                  <TouchableOpacity style={s.btnAction} onPress={() => demanderCloture(item)}>
                    <Ionicons name="checkmark-done-outline" size={18} color="#34D399" />
                  </TouchableOpacity>
                  <TouchableOpacity style={s.btnAction} onPress={() => ouvrirEdition(item)}>
                    <Ionicons name="create-outline" size={18} color="#E2E8F0" />
                  </TouchableOpacity>
                  <TouchableOpacity style={s.btnAction} onPress={() => demanderSuppression(item)}>
                    <Ionicons name="trash-outline" size={18} color="#F87171" />
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      </View>

      {/* Formulaire */}
      <Modal visible={formVisible} transparent animationType="slide" onRequestClose={() => setFormVisible(false)}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={s.modal}>
            <Text style={s.modalTitre}>
              {editionId === null ? 'Nouvelle maintenance' : 'Modifier la maintenance'}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={s.label}>Équipement *</Text>
              {equipements.length === 0 ? (
                <View>
                  <Text style={s.detail}>Aucun équipement enregistré. Ajoutez-en un d'abord.</Text>
                  <TouchableOpacity
                    onPress={() => {
                      setFormVisible(false);
                      router.push('/equipements' as any);
                    }}
                  >
                    <Text style={s.lien}>Aller à l'inventaire →</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={s.chips}>
                  {equipements.map((e) => (
                    <TouchableOpacity
                      key={e.id}
                      onPress={() => setForm((f) => ({ ...f, equipement_id: e.id }))}
                      style={[s.chip, form.equipement_id === e.id && s.chipActif]}
                    >
                      <Text style={[s.chipTexte, form.equipement_id === e.id && s.chipTexteActif]}>
                        {e.nom}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <Text style={s.label}>Type de maintenance</Text>
              <View style={s.chips}>
                {(['Préventive', 'Curative'] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setForm((f) => ({ ...f, type: t }))}
                    style={[s.chip, form.type === t && s.chipActif]}
                  >
                    <Text style={[s.chipTexte, form.type === t && s.chipTexteActif]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Date prévue (AAAA-MM-JJ)</Text>
              <TextInput
                style={s.input}
                value={form.date}
                onChangeText={(t) => setForm((f) => ({ ...f, date: t }))}
                placeholder="2026-11-15"
                placeholderTextColor="#475569"
                autoCapitalize="none"
              />
              <View style={[s.chips, { marginTop: 8 }]}>
                {[
                  { l: "Aujourd'hui", n: 0 },
                  { l: 'Demain', n: 1 },
                  { l: '+ 7 jours', n: 7 },
                  { l: '+ 30 jours', n: 30 },
                ].map((r) => (
                  <TouchableOpacity
                    key={r.l}
                    style={s.chipPetit}
                    onPress={() => setForm((f) => ({ ...f, date: dansJours(r.n) }))}
                  >
                    <Text style={s.chipPetitTexte}>{r.l}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Commentaire</Text>
              <TextInput
                style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]}
                value={form.commentaire}
                onChangeText={(t) => setForm((f) => ({ ...f, commentaire: t }))}
                placeholder="ex. Mise à jour du firmware et nettoyage"
                placeholderTextColor="#475569"
                multiline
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

      {/* Confirmation (suppression / clôture) */}
      <Modal visible={!!confirmation} transparent animationType="fade" onRequestClose={() => setConfirmation(null)}>
        <View style={[s.overlay, { justifyContent: 'center', padding: 24 }]}>
          <View style={[s.modal, { borderRadius: 16 }]}>
            <Text style={s.modalTitre}>{confirmation?.titre}</Text>
            <Text style={s.videTexte}>{confirmation?.texte}</Text>
            <View style={s.modalActions}>
              <TouchableOpacity style={s.btnSecondaire} onPress={() => setConfirmation(null)}>
                <Text style={s.btnSecondaireTexte}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btnPrimaire, { backgroundColor: confirmation?.couleur ?? '#2563EB' }]}
                onPress={executerConfirmation}
              >
                <Text style={s.btnPrimaireTexte}>{confirmation?.bouton}</Text>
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
  btnAjout: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#2563EB',
    paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10,
  },
  btnAjoutTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  mois: { color: '#38BDF8', fontSize: 12, fontWeight: '700', letterSpacing: 1, marginTop: 16, marginBottom: 8, textTransform: 'uppercase' },

  card: {
    flexDirection: 'row', gap: 12, backgroundColor: '#111A2E', borderWidth: 1,
    borderColor: '#1F2B47', borderRadius: 14, padding: 12, alignItems: 'center', marginBottom: 10,
  },
  dateBox: {
    width: 52, height: 56, borderRadius: 12, backgroundColor: '#1E293B',
    alignItems: 'center', justifyContent: 'center',
  },
  dateJour: { color: '#94A3B8', fontSize: 11, textTransform: 'uppercase' },
  dateNum: { color: '#F1F5F9', fontSize: 20, fontWeight: '700' },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cardNom: { color: '#F1F5F9', fontSize: 15, fontWeight: '600' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  badgeTexte: { fontSize: 11, fontWeight: '700' },
  detail: { color: '#94A3B8', fontSize: 12, marginTop: 3 },
  statut: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  btnAction: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: '#1E293B',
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
    borderColor: '#1F2B47', backgroundColor: '#0B1220',
  },
  chipActif: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipTexte: { color: '#94A3B8', fontSize: 13 },
  chipTexteActif: { color: '#FFFFFF', fontWeight: '600' },
  chipPetit: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#1E293B',
  },
  chipPetitTexte: { color: '#CBD5E1', fontSize: 12 },
  lien: { color: '#38BDF8', fontSize: 13, fontWeight: '600', marginTop: 10 },
  erreur: { color: '#F87171', fontSize: 12, marginTop: 12 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  btnPrimaire: { backgroundColor: '#2563EB', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10 },
  btnPrimaireTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  btnSecondaire: {
    borderWidth: 1, borderColor: '#334155', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 10,
  },
  btnSecondaireTexte: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },
});