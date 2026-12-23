'use client';

import { type FormEvent, useEffect, useState } from 'react';
import Image from 'next/image';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { ImagePlus, LogOut, Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import { paintings as originalPaintings, type Painting } from '@/lib/art-data';
import { getFirebaseServices, isFirebaseConfigured } from '@/lib/firebase';
import {
  importOriginalPaintings,
  removePainting,
  savePainting,
  subscribeToPaintings,
} from '@/lib/firestore-paintings';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

const editorUids = [
  process.env.NEXT_PUBLIC_FIREBASE_EDITOR_UID,
  process.env.NEXT_PUBLIC_FIREBASE_EDITOR_UID2,
].filter((uid): uid is string => Boolean(uid));

function createSlug(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function isAllowedImageUrl(value: string) {
  if (value.startsWith('/media/')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'res.cloudinary.com' &&
      url.pathname.includes('/image/upload/');
  } catch {
    return false;
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.';
}

export default function ManagePaintings() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [gallery, setGallery] = useState<Painting[]>(originalPaintings);
  const [galleryReady, setGalleryReady] = useState(false);
  const [firestoreEmpty, setFirestoreEmpty] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState(originalPaintings[0]?.contact ?? '');
  const [imageUrl, setImageUrl] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }

    const { auth } = getFirebaseServices();
    return onAuthStateChanged(
      auth,
      (currentUser) => {
        setUser(currentUser);
        setAuthReady(true);
        setError('');
      },
      (authError) => {
        setError(`No se pudo comprobar la sesión: ${authError.message}`);
        setAuthReady(true);
      }
    );
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    return subscribeToPaintings(
      (savedPaintings, isEmpty) => {
        setFirestoreEmpty(isEmpty);
        setGallery(isEmpty ? originalPaintings : savedPaintings);
        setGalleryReady(true);
        setError('');
      },
      (loadError) => {
        setGalleryReady(true);
        setError(`No se pudieron cargar las obras: ${loadError.message}`);
      }
    );
  }, []);

  const clearForm = () => {
    setEditingId(null);
    setName('');
    setYear(String(new Date().getFullYear()));
    setDescription('');
    setContact(originalPaintings[0]?.contact ?? '');
    setImageUrl('');
  };

  const startEditing = (painting: Painting) => {
    setEditingId(painting.id);
    setName(painting.name);
    setYear(String(painting.year));
    setDescription(painting.description);
    setContact(painting.contact);
    setImageUrl(painting.imageUrl);
    setNotice('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { auth } = getFirebaseServices();
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (loginError) {
      setError(`No se pudo iniciar sesión: ${errorMessage(loginError)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');

    const normalizedName = name.trim();
    const numericYear = Number(year);
    if (!normalizedName || !description.trim() || !contact.trim() || !Number.isInteger(numericYear) || numericYear < 1000 || numericYear > 9999) {
      setError('Completa el título, un año válido, la descripción y el teléfono de contacto.');
      return;
    }
    if (description.trim().length > 1000 || normalizedName.length > 80 || contact.trim().length > 40) {
      setError('El título, la descripción o el teléfono superan el límite permitido.');
      return;
    }
    if (!isAllowedImageUrl(imageUrl.trim())) {
      setError('Usa una ruta local /media/ existente o una URL segura de imagen de Cloudinary.');
      return;
    }

    const existing = gallery.find((painting) => painting.id === editingId);
    let slug = existing?.slug ?? createSlug(normalizedName);
    if (!slug) {
      setError('El título no puede generar una dirección válida. Agrega letras o números.');
      return;
    }
    if (!existing) {
      let suffix = 2;
      while (gallery.some((painting) => painting.slug === slug)) {
        slug = `${createSlug(normalizedName)}-${suffix++}`;
      }
    }

    const painting: Painting = {
      id: existing?.id ?? crypto.randomUUID(),
      slug,
      name: normalizedName,
      year: numericYear,
      description: description.trim(),
      contact: contact.trim(),
      imageUrl: imageUrl.trim(),
      imageHint: normalizedName.toLowerCase(),
    };

    setBusy(true);
    try {
      await savePainting(painting);
      clearForm();
      setNotice(existing ? 'La obra se actualizó.' : 'La obra se agregó a la galería.');
    } catch (saveError) {
      setError(`No se pudo guardar la obra: ${errorMessage(saveError)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (painting: Painting) => {
    if (!window.confirm(`¿Quitar "${painting.name}" de la galería?`)) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await removePainting(painting.id);
      if (editingId === painting.id) clearForm();
      setNotice('La obra se quitó de la galería.');
    } catch (removeError) {
      setError(`No se pudo quitar la obra: ${errorMessage(removeError)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await importOriginalPaintings();
      setNotice('Las obras originales se importaron a Firestore.');
    } catch (importError) {
      setError(`No se pudieron importar las obras: ${errorMessage(importError)}`);
    } finally {
      setBusy(false);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-4xl font-bold font-headline text-primary">Administrar obras</h1>
        <p role="alert" className="rounded-md bg-destructive/15 p-4 text-sm text-destructive">
          Firebase todavía no está conectado a esta aplicación. Configura las variables NEXT_PUBLIC_FIREBASE_* localmente y en Vercel para habilitar la administración.
        </p>
      </div>
    );
  }

  if (!authReady) {
    return <p className="text-center text-muted-foreground">Comprobando la sesión...</p>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <header className="space-y-2 text-center">
          <h1 className="text-4xl font-bold font-headline text-primary">Administrar obras</h1>
          <p className="text-muted-foreground">Inicia sesión con la cuenta autorizada para editar la galería.</p>
        </header>
        {error && <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
        <form onSubmit={handleLogin} className="space-y-4 rounded-xl border bg-card p-5 sm:p-8">
          <label className="block space-y-2 text-sm font-medium">
            Correo electrónico
            <Input required type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="block space-y-2 text-sm font-medium">
            Contraseña
            <Input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Iniciando sesión...' : 'Iniciar sesión'}
          </Button>
        </form>
      </div>
    );
  }

  if (!editorUids.includes(user.uid)) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="text-3xl font-bold font-headline text-primary">Cuenta sin permiso de edición</h1>
        <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">
          Esta cuenta no coincide con el UID de editor configurado para la galería.
        </p>
        <Button type="button" variant="outline" onClick={() => void signOut(getFirebaseServices().auth)}>
          <LogOut />
          Cerrar sesión
        </Button>
      </div>
    );
  }

  if (!galleryReady) {
    return <p className="text-center text-muted-foreground">Cargando tus obras...</p>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold font-headline text-primary sm:text-5xl">Administrar obras</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sesión: {user.email}</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void signOut(getFirebaseServices().auth)}>
          <LogOut />
          Cerrar sesión
        </Button>
      </header>

      <aside className="rounded-lg border border-accent/40 bg-accent/10 p-4 text-sm leading-relaxed">
        Agrega una obra, pega la Secure URL de su imagen de Cloudinary y guarda. Los cambios se publican en la galería.
      </aside>

      {error && <p role="alert" className="rounded-md bg-destructive/15 p-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="rounded-md bg-accent/15 p-3 text-sm">{notice}</p>}

      {firestoreEmpty ? (
        <section className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">Importar la galería actual</h2>
          <p className="text-sm text-muted-foreground">
            Firestore está vacío. Importa las {originalPaintings.length} obras actuales una sola vez; la importación se cancela si ya hay registros.
          </p>
          <Button type="button" variant="outline" onClick={() => void handleImport()} disabled={busy}>
            <RotateCcw />
            Importar obras originales
          </Button>
        </section>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border bg-card p-5 sm:p-8">
            <h2 className="text-2xl font-bold font-headline">{editingId ? 'Editar obra' : 'Agregar una obra'}</h2>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="space-y-2 text-sm font-medium">
                Título
                <Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
              </label>
              <label className="space-y-2 text-sm font-medium">
                Año
                <Input required type="number" min="1000" max="9999" value={year} onChange={(event) => setYear(event.target.value)} />
              </label>
            </div>
            <label className="block space-y-2 text-sm font-medium">
              Descripción
              <Textarea required maxLength={1000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Teléfono de contacto
              <Input required maxLength={40} value={contact} onChange={(event) => setContact(event.target.value)} />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Secure URL de la imagen
              <Input
                required
                type="text"
                placeholder="https://res.cloudinary.com/..."
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              La imagen debe estar en Cloudinary (HTTPS, `res.cloudinary.com`) o ser una ruta existente bajo `/media/`.
            </p>
            {imageUrl && isAllowedImageUrl(imageUrl) && (
              <Image
                src={imageUrl}
                alt="Vista previa de la obra"
                width={120}
                height={160}
                unoptimized
                className="h-40 w-30 rounded object-cover"
              />
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={busy}>
                {editingId ? <Pencil /> : <ImagePlus />}
                {busy ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Agregar pintura'}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={clearForm} disabled={busy}>
                  <X />
                  Cancelar
                </Button>
              )}
            </div>
          </form>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold font-headline">Obras de la galería ({gallery.length})</h2>
            <ul className="space-y-3">
              {gallery.map((painting) => (
                <li key={painting.id} className="flex items-center gap-4 rounded-lg border bg-card p-3 sm:p-4">
                  <Image src={painting.imageUrl} alt="" width={56} height={72} unoptimized className="h-[72px] w-14 shrink-0 rounded object-cover" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold">{painting.name}</h3>
                    <p className="text-sm text-muted-foreground">{painting.year}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => startEditing(painting)} disabled={busy} aria-label={`Editar ${painting.name}`}>
                      <Pencil />
                      <span className="hidden sm:inline">Editar</span>
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleRemove(painting)} disabled={busy} aria-label={`Quitar ${painting.name}`}>
                      <Trash2 />
                      <span className="hidden sm:inline">Quitar</span>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
