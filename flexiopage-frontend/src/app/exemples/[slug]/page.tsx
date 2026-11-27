import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SHOWCASE_PRODUCTS, showcaseBySlug } from '@/data/showcase-products';
import ShowcaseProductView from './showcase-product.client';

interface Props {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return SHOWCASE_PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = showcaseBySlug(slug);
  if (!product) return {};
  return {
    title: `${product.name} — ${product.category.fr}`,
    description: product.tagline.fr,
    alternates: { canonical: `/exemples/${product.slug}` },
  };
}

export default async function ShowcaseProductPage({ params }: Props) {
  const { slug } = await params;
  if (!showcaseBySlug(slug)) notFound();
  return <ShowcaseProductView slug={slug} />;
}
