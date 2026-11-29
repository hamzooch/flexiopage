'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { storesApi } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { StoreType } from '@/components/dashboard/store-editor';

interface Props {
  store: StoreType;
  onOpen: (blockId: string) => void;
}

interface Step {
  id: string;
  title: string;
  hint: string;
  done: boolean;
  blockId?: string;
  href?: string;
}

/**
 * Première vue de l'éditeur. Les étapes se cochent toutes seules à partir
 * des données de la boutique. Chaque ligne ouvre la section concernée.
 */
export function StoreSetupGuide({ store, onOpen }: Props) {
  const [productCount, setProductCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    storesApi
      .listProducts(store._id)
      .then((res) => {
        if (cancelled) return;
        const list = (res.data as { products?: unknown[] }).products || [];
        setProductCount(list.length);
      })
      .catch(() => {
        if (!cancelled) setProductCount(0);
      });
    return () => { cancelled = true; };
  }, [store._id]);

  const isDigital = store.storeType === 'digital';
  const themeId = (store.theme as { templateId?: string } | undefined)?.templateId;
  const delivery = store.integrations?.delivery;
  const deliveryReady = !!(delivery?.pickupAddress?.city || (delivery?.enabled && delivery.apiKey));
  const count = productCount ?? 0;

  const steps: Step[] = [
    {
      id: 'identity',
      title: 'Nom et pays',
      hint: store.settings?.country
        ? 'Le pays, la devise et le fuseau sont en place.'
        : 'Le pays fixe la devise affichée aux clients.',
      done: !!store.settings?.country,
      blockId: 'identity',
    },
    {
      id: 'logo',
      title: 'Logo',
      hint: store.logo ? 'Logo ajouté.' : 'Le logo apparaît dans le menu et l’onglet du navigateur.',
      done: !!store.logo,
      blockId: 'branding',
    },
    {
      id: 'theme',
      title: 'Thème',
      hint: themeId ? 'Un thème est appliqué. Tu peux en changer.' : 'Choisis le look de la vitrine.',
      done: !!themeId,
      blockId: 'theme',
    },
    {
      id: 'product',
      title: 'Produits',
      hint: count > 0
        ? `${count} produit${count > 1 ? 's' : ''} dans le catalogue.`
        : 'Ajoute le premier produit que tu veux vendre.',
      done: count > 0,
      href: `/dashboard/products?storeId=${store._id}`,
    },
    ...(!isDigital ? [{
      id: 'delivery',
      title: 'Livraison',
      hint: deliveryReady
        ? 'Une adresse ou un livreur est renseigné.'
        : 'Indique d’où partent les colis.',
      done: deliveryReady,
      blockId: 'delivery',
    }] : []),
    {
      id: 'publish',
      title: 'Publier',
      hint: store.isPublished
        ? 'La boutique est visible par tes clients.'
        : 'Passe la boutique en ligne quand tu es prêt.',
      done: !!store.isPublished,
      blockId: 'identity',
    },
  ];

  const doneCount = steps.filter((step) => step.done).length;
  const nextId = steps.find((step) => !step.done)?.id;
  const allDone = productCount !== null && doneCount === steps.length;

  return (
    <div className="flex flex-1 flex-col">
      <div className="shrink-0 border-b border-border/60 px-5 py-4">
        <h2 className="text-sm font-semibold">
          {allDone ? 'Boutique prête' : 'Configure ta boutique'}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {productCount === null
            ? 'Chargement…'
            : allDone
              ? 'Les étapes sont faites. Tu peux personnaliser l’accueil quand tu veux.'
              : `${doneCount} sur ${steps.length} étapes. Tu peux les faire dans l’ordre que tu veux.`}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${productCount === null ? 0 : Math.round((doneCount / steps.length) * 100)}%` }}
          />
        </div>
      </div>

      <ul className="divide-y divide-border/60">
        {steps.map((step, index) => {
          const isNext = step.id === nextId;
          const inner = (
            <>
              <span
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  step.done
                    ? 'bg-emerald-500 text-white'
                    : isNext
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                )}
              >
                {step.done ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{step.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{step.hint}</span>
              </span>
              <span className={cn(
                'shrink-0 text-xs font-semibold',
                isNext ? 'text-primary' : 'text-muted-foreground',
              )}>
                {step.done ? 'Modifier' : isNext ? 'Continuer' : 'Ouvrir'}
                <ChevronRight className="ml-0.5 inline h-3.5 w-3.5" />
              </span>
            </>
          );
          const className = cn(
            'flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-muted/60',
            isNext && 'bg-primary/5',
          );
          return (
            <li key={step.id}>
              {step.href ? (
                <Link href={step.href} className={className}>{inner}</Link>
              ) : (
                <button type="button" onClick={() => step.blockId && onOpen(step.blockId)} className={className}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-auto border-t border-border/60 p-5">
        <button
          type="button"
          onClick={() => onOpen('hero')}
          className="text-sm font-medium text-primary hover:underline"
        >
          Personnaliser l’accueil
        </button>
        <p className="mt-1 text-xs text-muted-foreground">
          Bannière, produits, avis et le reste des sections sont dans le menu.
        </p>
      </div>
    </div>
  );
}
