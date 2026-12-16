import { Ionicons } from '@expo/vector-icons';
import * as Network from 'expo-network';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type IconName = keyof typeof Ionicons.glyphMap;

type Module = {
  titre: string;
  description: string;
  icone: IconName;
  route: string;
  couleur: string;
};

type Prochaine = {
  id: number;
  date: string;
  type: string;
  equipement_nom: string;
};

const APP_NOM = 'InfraCare';
const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
];

const GESTION: Module[] = [
  { titre: 'Inventaire', description: 'Routeurs, switches, postes et serveurs', icone: 'hardware-chip-outline', route: '/equipements', couleur: '#38BDF8' },
  { titre: 'Planification', description: 'Calendrier des maintenances préventives et curatives', icone: 'calendar-outline', route: '/planification', couleur: '#A78BFA' },
  { titre: 'Interventions', description: 'Historique et traçabilité des travaux', icone: 'construct-outline', route: '/interventions', couleur: '#FB923C' },
  { titre: 'Techniciens', description: 'Équipe de maintenance et spécialités', icone: 'people-outline', route: '/techniciens', couleur: '#34D399' },
];

const TERRAIN: Module[] = [
  { titre: 'Audit visuel', description: 'Photos avant / après intervention', icone: 'camera-outline', route: '/camera', couleur: '#F472B6' },
  { titre: 'Cartographie', description: 'Localisation des équipements et du technicien', icone: 'map-outline', route: '/carte', couleur: '#FACC15' },
  { titre: 'Rapports vocaux', description: "Mémos audio sur l'état des équipements", icone: 'mic-outline', route: '/notes-vocales', couleur: '#F87171' },
  { titre: 'Annuaire', description: 'Affecter un contact à une intervention', icone: 'call-outline', route: '/contacts', couleur: '#2DD4BF' },
];

function salutation(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function dateDuJour(): string {
  const d = new Date();
  const jour = JOURS[d.getDay()];
  return `${jour.charAt(0).toUpperCase()}${jour.slice(1)} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
}

// 2026-11-15 -> 15/11/2026
function dateFr(iso: string): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

type EtatReseau = 'verification' | 'en_ligne' | 'hors_ligne';

export default function Accueil() {
  const router = useRouter();
  const db = useSQLiteContext();
  const { width } = useWindowDimensions();
  const [reseau, setReseau] = useState<EtatReseau>('verification');
  const [typeReseau, setTypeReseau] = useState('');
  const [stats, setStats] = useState({ equipements: 0, techniciens: 0, planifiees: 0, enRetard: 0 });
  const [prochaines, setProchaines] = useState<Prochaine[]>([]);

  const GAP = 12;
  const colonnes = width >= 800 ? 4 : 2;
  const largeurUtile = Math.min(width, 960) - 40;
  const largeurCarte = Math.floor((largeurUtile - GAP * (colonnes - 1)) / colonnes);

  // Compteurs et échéances : rechargés à chaque retour sur l'accueil
  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const compter = async (sql: string) =>
            (await db.getFirstAsync<{ n: number }>(sql))?.n ?? 0;
          setStats({
            equipements: await compter('SELECT COUNT(*) AS n FROM equipements'),
            techniciens: await compter('SELECT COUNT(*) AS n FROM techniciens'),
            planifiees: await compter(
              "SELECT COUNT(*) AS n FROM maintenance_planifiee WHERE date >= date('now','localtime')"
            ),
            enRetard: await compter(
              "SELECT COUNT(*) AS n FROM maintenance_planifiee WHERE date < date('now','localtime')"
            ),
          });
          const lignes = await db.getAllAsync<Prochaine>(
            `SELECT m.id, m.date, m.type, e.nom AS equipement_nom
             FROM maintenance_planifiee m
             JOIN equipements e ON e.id = m.equipement_id
             WHERE m.date >= date('now','localtime')
             ORDER BY m.date ASC, m.id ASC
             LIMIT 3`
          );
          setProchaines(lignes);
        } catch (e) {
          console.warn('Lecture des données de l\'accueil impossible :', e);
        }
      })();
    }, [db])
  );

  const verifierReseau = useCallback(async () => {
    try {
      const etat = await Network.getNetworkStateAsync();
      const ok = !!etat.isConnected && etat.isInternetReachable !== false;
      setReseau(ok ? 'en_ligne' : 'hors_ligne');
      setTypeReseau(String(etat.type ?? ''));
    } catch {
      setReseau('hors_ligne');
    }
  }, []);

  useEffect(() => {
    verifierReseau();
    const timer = setInterval(verifierReseau, 3000);
    return () => clearInterval(timer);
  }, [verifierReseau]);

  const aller = (route: string) => router.push(route as any);

  const pill = {
    verification: { texte: 'Vérification…', couleur: '#94A3B8', icone: 'sync-outline' as IconName },
    en_ligne: { texte: 'Synchronisation disponible', couleur: '#34D399', icone: 'wifi' as IconName },
    hors_ligne: { texte: 'Mode hors ligne', couleur: '#FBBF24', icone: 'cloud-offline-outline' as IconName },
  }[reseau];

  const kpis: { valeur: number; label: string; icone: IconName; couleur: string }[] = [
    { valeur: stats.equipements, label: 'Équipements suivis', icone: 'hardware-chip-outline', couleur: '#38BDF8' },
    { valeur: stats.techniciens, label: 'Techniciens actifs', icone: 'people-outline', couleur: '#34D399' },
    { valeur: stats.planifiees, label: 'Maintenances planifiées', icone: 'calendar-outline', couleur: '#A78BFA' },
    { valeur: stats.enRetard, label: 'Interventions en retard', icone: 'alert-circle-outline', couleur: '#F87171' },
  ];

  const renderModules = (liste: Module[]) => (
    <View style={[styles.grille, { gap: GAP }]}>
      {liste.map((m) => (
        <TouchableOpacity
          key={m.route}
          activeOpacity={0.85}
          onPress={() => aller(m.route)}
          style={[styles.card, { width: largeurCarte }]}
        >
          <View style={styles.cardTop}>
            <View style={[styles.iconeBox, { backgroundColor: m.couleur + '1F' }]}>
              <Ionicons name={m.icone} size={22} color={m.couleur} />
            </View>
            <Ionicons name="chevron-forward" size={16} color="#475569" />
          </View>
          <Text style={styles.cardTitre}>{m.titre}</Text>
          <Text style={styles.cardDescription}>{m.description}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.page}>
          {/* En-tête */}
          <View style={styles.header}>
            <View style={styles.marque}>
              <View style={styles.logo}>
                <Ionicons name="shield-checkmark-outline" size={22} color="#38BDF8" />
              </View>
              <View>
                <Text style={styles.marqueNom}>{APP_NOM}</Text>
                <Text style={styles.marqueSous}>Gestion de maintenance du parc informatique</Text>
              </View>
            </View>
            <View style={[styles.pill, { borderColor: pill.couleur + '55' }]}>
              <Ionicons name={pill.icone} size={14} color={pill.couleur} />
              <Text style={[styles.pillTexte, { color: pill.couleur }]}>{pill.texte}</Text>
            </View>
          </View>

          {/* Bandeau principal */}
          <View style={styles.hero}>
            <Text style={styles.heroDate}>{dateDuJour().toUpperCase()}</Text>
            <Text style={styles.heroTitre}>{salutation()}, voici l'état de votre parc</Text>
            <Text style={styles.heroTexte}>
              Planifiez, tracez et documentez chaque intervention sur vos équipements réseau et
              informatiques, sur le terrain comme en mode hors ligne. Les données sont conservées
              localement sur le terminal
              {reseau === 'en_ligne' && typeReseau ? ` (réseau ${typeReseau.toLowerCase()}).` : '.'}
            </Text>
            <View style={styles.heroActions}>
              <TouchableOpacity style={styles.btnPrimaire} activeOpacity={0.85} onPress={() => aller('/planification')}>
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.btnPrimaireTexte}>Planifier une maintenance</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnSecondaire} activeOpacity={0.85} onPress={() => aller('/equipements')}>
                <Ionicons name="hardware-chip-outline" size={18} color="#E2E8F0" />
                <Text style={styles.btnSecondaireTexte}>Ajouter un équipement</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Indicateurs */}
          <SectionTitre titre="Indicateurs clés" sous="Vue d'ensemble de l'activité de maintenance" />
          <View style={[styles.grille, { gap: GAP }]}>
            {kpis.map((k) => (
              <View key={k.label} style={[styles.kpi, { width: largeurCarte }]}>
                <View style={styles.kpiTop}>
                  <Ionicons name={k.icone} size={18} color={k.couleur} />
                  <Text style={styles.kpiValeur}>{k.valeur}</Text>
                </View>
                <Text style={styles.kpiLabel}>{k.label}</Text>
              </View>
            ))}
          </View>

          {/* Gestion */}
          <SectionTitre titre="Gestion du parc" sous="Inventaire, planification et suivi des interventions" />
          {renderModules(GESTION)}

          {/* Terrain */}
          <SectionTitre titre="Outils terrain" sous="Capture de preuves et localisation en intervention" />
          {renderModules(TERRAIN)}

          {/* Prochaines maintenances */}
          <SectionTitre titre="Prochaines maintenances" sous="Échéances à venir" />
          {prochaines.length === 0 ? (
            <View style={styles.vide}>
              <Ionicons name="checkmark-circle-outline" size={28} color="#34D399" />
              <Text style={styles.videTitre}>Aucune maintenance planifiée</Text>
              <Text style={styles.videTexte}>
                Programmez une maintenance préventive pour anticiper les pannes de vos équipements critiques.
              </Text>
              <TouchableOpacity onPress={() => aller('/planification')} activeOpacity={0.85}>
                <Text style={styles.lien}>Créer une planification →</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              {prochaines.map((p) => {
                const curative = p.type === 'Curative';
                return (
                  <TouchableOpacity
                    key={p.id}
                    style={styles.prochaine}
                    activeOpacity={0.85}
                    onPress={() => aller('/planification')}
                  >
                    <View style={styles.prochaineDate}>
                      <Ionicons name="calendar-outline" size={16} color="#A78BFA" />
                      <Text style={styles.prochaineDateTexte}>{dateFr(p.date)}</Text>
                    </View>
                    <Text style={styles.prochaineNom} numberOfLines={1}>
                      {p.equipement_nom}
                    </Text>
                    <View style={[styles.prochaineBadge, { backgroundColor: curative ? '#FB923C22' : '#38BDF822' }]}>
                      <Text style={[styles.prochaineBadgeTexte, { color: curative ? '#FB923C' : '#38BDF8' }]}>
                        {p.type}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity onPress={() => aller('/planification')} activeOpacity={0.85}>
                <Text style={[styles.lien, { textAlign: 'center' }]}>Voir tout le planning →</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Pied de page */}
          <Text style={styles.pied}>
            {APP_NOM} · Version 1.0 · Faculté des Sciences Informatiques, Université Protestante de Lubumbashi
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function SectionTitre({ titre, sous }: { titre: string; sous: string }) {
  return (
    <View style={styles.sectionBox}>
      <Text style={styles.sectionTitre}>{titre}</Text>
      <Text style={styles.sectionSous}>{sous}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B1220' },
  page: { width: '100%', maxWidth: 960, alignSelf: 'center', padding: 20, paddingBottom: 40 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  marque: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0EA5E91F',
    borderWidth: 1,
    borderColor: '#38BDF855',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marqueNom: { color: '#F1F5F9', fontSize: 20, fontWeight: '700', letterSpacing: 0.3 },
  marqueSous: { color: '#94A3B8', fontSize: 12, marginTop: 1 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: '#111A2E',
  },
  pillTexte: { fontSize: 12, fontWeight: '600' },

  hero: {
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: '#1F2B47',
    borderLeftWidth: 4,
    borderLeftColor: '#38BDF8',
    borderRadius: 16,
    padding: 20,
    marginBottom: 8,
  },
  heroDate: { color: '#38BDF8', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  heroTitre: { color: '#F1F5F9', fontSize: 22, fontWeight: '700', marginTop: 8 },
  heroTexte: { color: '#94A3B8', fontSize: 13, lineHeight: 20, marginTop: 8 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  btnPrimaire: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  btnPrimaireTexte: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  btnSecondaire: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  btnSecondaireTexte: { color: '#E2E8F0', fontSize: 13, fontWeight: '600' },

  sectionBox: { marginTop: 24, marginBottom: 12 },
  sectionTitre: { color: '#F1F5F9', fontSize: 16, fontWeight: '700' },
  sectionSous: { color: '#64748B', fontSize: 12, marginTop: 2 },

  grille: { flexDirection: 'row', flexWrap: 'wrap' },

  kpi: {
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: '#1F2B47',
    borderRadius: 14,
    padding: 14,
  },
  kpiTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  kpiValeur: { color: '#F1F5F9', fontSize: 26, fontWeight: '700' },
  kpiLabel: { color: '#94A3B8', fontSize: 12, marginTop: 6 },

  card: {
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: '#1F2B47',
    borderRadius: 14,
    padding: 14,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  iconeBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitre: { color: '#F1F5F9', fontSize: 14, fontWeight: '600' },
  cardDescription: { color: '#94A3B8', fontSize: 11, lineHeight: 16, marginTop: 4 },

  prochaine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: '#1F2B47',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  prochaineDate: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prochaineDateTexte: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  prochaineNom: { color: '#F1F5F9', fontSize: 14, fontWeight: '600', flex: 1 },
  prochaineBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  prochaineBadgeTexte: { fontSize: 11, fontWeight: '700' },

  vide: {
    backgroundColor: '#111A2E',
    borderWidth: 1,
    borderColor: '#1F2B47',
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
  },
  videTitre: { color: '#F1F5F9', fontSize: 14, fontWeight: '600', marginTop: 8 },
  videTexte: { color: '#94A3B8', fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 4, maxWidth: 420 },
  lien: { color: '#38BDF8', fontSize: 13, fontWeight: '600', marginTop: 12 },

  pied: { color: '#475569', fontSize: 11, textAlign: 'center', marginTop: 32, lineHeight: 16 },
});