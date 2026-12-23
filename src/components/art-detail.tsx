'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, GalleryHorizontal } from 'lucide-react';
import { paintings as originalPaintings, type Painting } from '@/lib/art-data';
import { isFirebaseConfigured } from '@/lib/firebase';
import { subscribeToPaintings } from '@/lib/firestore-paintings';
import { Button } from '@/components/ui/button';
import { DecorativeLine } from '@/components/decorative-line';

export default function ArtDetail({ slug }: { slug: string }) {
  const [gallery, setGallery] = useState(originalPaintings);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoaded(true);
      return;
    }

    return subscribeToPaintings(
      (savedPaintings, isEmpty) => {
        setGallery(isEmpty ? originalPaintings : savedPaintings);
        setError('');
        setLoaded(true);
      },
      (loadError) => {
        setError(`No se pudieron cargar las obras: ${loadError.message}`);
        setLoaded(true);
      }
    );
  }, []);

  const sortedGallery = [...gallery].sort((a: Painting, b: Painting) => a.year - b.year || a.name.localeCompare(b.name));
  const currentIndex = sortedGallery.findIndex((painting) => painting.slug === slug);
  const painting = sortedGallery[currentIndex];

  if (!loaded) {
    return <p className="text-center text-muted-foreground">Cargando obra...</p>;
  }

  if (!painting) {
    return (
      <div className="space-y-4 text-center">
        {error && <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
        <h1 className="text-3xl font-bold font-headline text-primary">Obra no encontrada</h1>
        <Button asChild variant="secondary">
          <Link href="/">Volver a la galería</Link>
        </Button>
      </div>
    );
  }

  const previous = currentIndex > 0 ? sortedGallery[currentIndex - 1] : null;
  const next = currentIndex < sortedGallery.length - 1 ? sortedGallery[currentIndex + 1] : null;

  return (
    <article className="max-w-6xl mx-auto">
      {error && <p role="alert" className="mb-6 rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-8 md:gap-12">
        <div className="md:col-span-3">
          <div className="aspect-[3/4] bg-card rounded-lg overflow-hidden shadow-lg">
            <Image
              src={painting.imageUrl}
              alt={painting.name}
              width={600}
              height={800}
              unoptimized
              className="w-full h-full object-cover"
              data-ai-hint={painting.imageHint}
              priority
            />
          </div>
        </div>
        <div className="md:col-span-2 flex flex-col">
          <div className="flex-grow">
            <h1 className="text-4xl lg:text-5xl font-bold font-headline text-primary">{painting.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">({painting.year})</p>
            <DecorativeLine className="my-6 text-accent" />
            <p className="text-lg leading-relaxed">{painting.description}</p>
            <p className="mt-8 text-3xl font-headline text-accent font-bold">
              <a href={`tel:${painting.contact}`}>{painting.contact}</a>
            </p>
          </div>

          <div className="mt-12 space-y-4">
            <div className="flex justify-between items-center gap-4">
              {previous ? (
                <Button asChild variant="outline" className="flex-1">
                  <Link href={`/art/${previous.slug}`} aria-label={`Go to previous painting: ${previous.name}`}>
                    <ArrowLeft />
                    Previous
                  </Link>
                </Button>
              ) : <div className="flex-1" />}
              {next ? (
                <Button asChild variant="outline" className="flex-1">
                  <Link href={`/art/${next.slug}`} aria-label={`Go to next painting: ${next.name}`}>
                    Next
                    <ArrowRight />
                  </Link>
                </Button>
              ) : <div className="flex-1" />}
            </div>
            <Button asChild variant="secondary" className="w-full">
              <Link href="/">
                <GalleryHorizontal className="mr-2" />
                Back to Gallery
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
