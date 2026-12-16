import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// Import sécurisé de react-native-maps pour éviter les plantages sur le web
let MapView: any = null;
let Marker: any = null;
try {
  const Maps = require('react-native-maps');
  MapView = Maps.default;
  Marker = Maps.Marker;
} catch {
  MapView = null;
  Marker = null;
}

export default function CarteScreen() {
  const router = useRouter();
  const [region, setRegion] = useState({
    latitude: -11.664167, // Lubumbashi par défaut
    longitude: 27.479444,
    latitudeDelta: 0.01,
    longitudeDelta: 0.01,
  });
  const [markerCoords, setMarkerCoords] = useState({
    latitude: -11.664167,
    longitude: 27.479444,
  });
  const [info, setInfo] = useState("Recherche de la position GPS...");

  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setInfo("Permission GPS refusée. Affichage de Lubumbashi (Centre).");
          return;
        }
        const loc = await Location.getCurrentPositionAsync({});
        const current = {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.005,
          longitudeDelta: 0.005,
        };
        setRegion(current);
        setMarkerCoords({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        setInfo("Position du technicien localisée avec succès.");
      } catch {
        setInfo("Mode simulation cartographique (Lubumbashi).");
      }
    })();
  }, []);

  return (
    <SafeAreaView style={s.container}>
      <View style={s.page}>
        {/* En-tête */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => router.back()} style={s.btnRond}>
            <Ionicons name="arrow-back" size={20} color="#E2E8F0" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titre}>Cartographie</Text>
            <Text style={s.sousTitre}>Localisation des équipements et du technicien</Text>
          </View>
        </View>

        {/* Contenu : Vraie Carte MapView ou Boîte de secours sur le Web */}
        <View style={s.carteContainer}>
          {MapView && Platform.OS !== 'web' ? (
            <MapView
              style={s.map}
              region={region}
              showsUserLocation={true}
              showsMyLocationButton={true}
            >
              <Marker
                coordinate={markerCoords}
                title="Position du Technicien"
                description="InfraCare - Intervention en cours"
              />
            </MapView>
          ) : (
            <View style={s.fallbackBox}>
              <Ionicons name="map-outline" size={56} color="#38BDF8" />
              <Text style={s.fallbackTitre}>Vue Cartographique interactive</Text>
              <Text style={s.fallbackTexte}>
                {info}
              </Text>
              <View style={s.coordBadge}>
                <Text style={s.coordTexte}>Lat: {markerCoords.latitude.toFixed(6)}</Text>
                <Text style={s.coordTexte}>Long: {markerCoords.longitude.toFixed(6)}</Text>
              </View>
            </View>
          )}
        </View>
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
  carteContainer: {
    flex: 1, borderRadius: 16, overflow: 'hidden', borderWidth: 1,
    borderColor: '#1F2B47', backgroundColor: '#111A2E',
  },
  map: { width: '100%', height: '100%' },
  fallbackBox: {
    flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 12,
  },
  fallbackTitre: { color: '#F1F5F9', fontSize: 16, fontWeight: '700', marginTop: 8 },
  fallbackTexte: { color: '#94A3B8', fontSize: 13, textAlign: 'center', maxWidth: 300 },
  coordBadge: {
    backgroundColor: '#0B1220', borderWidth: 1, borderColor: '#1F2B47',
    borderRadius: 10, padding: 12, marginTop: 10, alignItems: 'center', gap: 4, width: '100%', maxWidth: 260,
  },
  coordTexte: { color: '#38BDF8', fontSize: 13, fontWeight: '600' },
});