'use client';

import { useEffect, useState } from 'react';
import { ArtCard } from '@/components/art-card';
import { paintings as originalPaintings, type Painting } from '@/lib/art-data';
import { isFirebaseConfigured } from '@/lib/firebase';
import { subscribeToPaintings } from '@/lib/firestore-paintings';

function sortPaintings(items: Painting[]) {
  return [...items].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
}

export function Gallery() {
  const [gallery, setGallery] = useState(originalPaintings);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    return subscribeToPaintings(
      (savedPaintings, isEmpty) => {
        setGallery(sortPaintings(isEmpty ? originalPaintings : savedPaintings));
        setError('');
      },
      (loadError) => setError(`No se pudieron cargar las obras: ${loadError.message}`)
    );
  }, []);

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold font-headline tracking-tight text-primary sm:text-5xl lg:text-6xl">
          Mayte Collection
        </h1>
        <p className="mt-4 max-w-2xl mx-auto text-lg text-muted-foreground">
          Discover the rich heritage and vibrant stories of a cuban woman inspired in Ecuador through her art.
        </p>
      </div>
      {error && <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {gallery.map((painting) => (
          <ArtCard key={painting.id} painting={painting} />
        ))}
      </div>
    </div>
  );
}
