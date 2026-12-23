import ArtDetail from '@/components/art-detail';

interface ArtPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function ArtPage({ params }: ArtPageProps) {
  const { slug } = await params;
  return <ArtDetail slug={slug} />;
}
