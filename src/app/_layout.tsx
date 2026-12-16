import { Stack } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { Suspense } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

// Affiche les erreurs de démarrage (base de données comprise) au lieu d'une page blanche
export { ErrorBoundary } from 'expo-router';

const NOM_BASE = 'maintenance.db';

async function migrerBase(db: SQLiteDatabase) {
  const VERSION = 1;

  await db.execAsync('PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const actuelle = row?.user_version ?? 0;
  if (actuelle >= VERSION) return;

  // Ordre important : les tables référencées d'abord
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS equipements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      type TEXT NOT NULL,
      adresse_ip TEXT,
      localisation TEXT,
      latitude REAL,
      longitude REAL,
      date_installation TEXT
    );

    CREATE TABLE IF NOT EXISTS techniciens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nom TEXT NOT NULL,
      specialite TEXT,
      telephone TEXT
    );

    CREATE TABLE IF NOT EXISTS interventions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipement_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      description TEXT,
      technicien TEXT,
      FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS maintenance_planifiee (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipement_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('Préventive', 'Curative')),
      commentaire TEXT,
      FOREIGN KEY (equipement_id) REFERENCES equipements(id) ON DELETE CASCADE
    );
  `);

  await db.execAsync(`PRAGMA user_version = ${VERSION};`);
}

function Chargement() {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#0B1220',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
      }}
    >
      <ActivityIndicator color="#38BDF8" />
      <Text style={{ color: '#94A3B8', fontSize: 13 }}>Initialisation de la base de données…</Text>
    </View>
  );
}

export default function RootLayout() {
  console.log('LAYOUT v5 charge, base =', NOM_BASE);

  return (
    <Suspense fallback={<Chargement />}>
      <SQLiteProvider databaseName={NOM_BASE} onInit={migrerBase} useSuspense>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#0B1220' },
          }}
        />
      </SQLiteProvider>
    </Suspense>
  );
}