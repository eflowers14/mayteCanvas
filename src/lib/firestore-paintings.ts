import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { Painting } from '@/lib/art-data';
import { paintings as originalPaintings } from '@/lib/art-data';
import { getFirebaseServices } from '@/lib/firebase';

function isPainting(value: unknown): value is Painting {
  if (typeof value !== 'object' || value === null) return false;
  const painting = value as Record<string, unknown>;
  return (
    typeof painting.id === 'string' &&
    typeof painting.slug === 'string' &&
    typeof painting.name === 'string' &&
    typeof painting.description === 'string' &&
    typeof painting.contact === 'string' &&
    typeof painting.imageUrl === 'string' &&
    typeof painting.imageHint === 'string' &&
    typeof painting.year === 'number' &&
    Number.isInteger(painting.year)
  );
}

function parsePaintings(docs: { id: string; data: () => unknown }[]): Painting[] {
  return docs.map((snapshot) => {
    const data: unknown = snapshot.data();
    if (!isPainting(data) || data.id !== snapshot.id) {
      throw new Error(`Painting document "${snapshot.id}" has invalid data.`);
    }
    return data;
  });
}

export function subscribeToPaintings(
  onChange: (paintings: Painting[], isEmpty: boolean) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const { db } = getFirebaseServices();
  return onSnapshot(
    collection(db, 'paintings'),
    (snapshot) => {
      try {
        onChange(parsePaintings(snapshot.docs), snapshot.empty);
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Painting data is invalid.'));
      }
    },
    onError
  );
}

export async function savePainting(painting: Painting): Promise<void> {
  const { db } = getFirebaseServices();
  const batch = writeBatch(db);
  batch.set(doc(db, 'paintings', painting.id), painting);
  await batch.commit();
}

export async function removePainting(id: string): Promise<void> {
  const { db } = getFirebaseServices();
  const batch = writeBatch(db);
  batch.delete(doc(db, 'paintings', id));
  await batch.commit();
}

export async function importOriginalPaintings(): Promise<void> {
  const { db } = getFirebaseServices();
  const collectionRef = collection(db, 'paintings');
  const snapshot = await getDocs(collectionRef);
  if (!snapshot.empty) {
    throw new Error('The gallery already has Firestore records; import was stopped to avoid overwriting them.');
  }

  const batch = writeBatch(db);
  for (const painting of originalPaintings) {
    batch.set(doc(db, 'paintings', painting.id), painting);
  }
  await batch.commit();
}
