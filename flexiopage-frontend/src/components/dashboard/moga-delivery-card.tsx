'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2, Power, RotateCcw, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { extractApiError, storesApi } from '@/lib/api';
import { cn } from '@/lib/utils';

type LinkStatus = 'off' | 'pending' | 'ready' | 'error';

interface DeliveryStatus {
  linkStatus: LinkStatus;
  enabled: boolean;
  lastError: string | null;
  failedOrder: { orderId: string; orderNumber: string; error: string } | null;
}

const COPY: Record<LinkStatus, { label: string; text: string; tone: string }> = {
  off: {
    label: 'Inactive',
    text: 'Active la livraison. Les commandes partent chez MogaDelivery, sans clé à coller.',
    tone: 'border-border/60 bg-muted/30 text-muted-foreground',
  },
  pending: {
    label: 'En attente',
    text: 'La livraison est demandée. Elle s’activera dès que la connexion avec MogaDelivery sera finalisée.',
    tone: 'border-amber-500/30 bg-amber-500/10 text-amber-900',
  },
  ready: {
    label: 'Prête',
    text: 'Les nouvelles commandes partent chez MogaDelivery.',
    tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900',
  },
  error: {
    label: 'À réessayer',
    text: 'La connexion n’a pas abouti.',
    tone: 'border-rose-500/30 bg-rose-500/10 text-rose-900',
  },
};

export function MogaDeliveryCard({
  storeId,
  country,
  onChanged,
}: {
  storeId: string;
  country?: string;
  onChanged?: () => void;
}) {
  const [status, setStatus] = useState<DeliveryStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await storesApi.getDeliveryStatus(storeId);
    setStatus(res.data);
  }, [storeId]);

  useEffect(() => {
    void load().catch(() => setNotice('Impossible de lire l’état de la livraison.'));
  }, [load]);

  const link = status?.linkStatus || 'off';
  const copy = COPY[link];
  const countryOk = (country || '').trim().length === 2;

  async function activate() {
    if (!countryOk) {
      setNotice('Indique le pays de la boutique (2 lettres) dans Identité.');
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const res = await storesApi.connectMogaDelivery(storeId, { country });
      setNotice(res.data.message || null);
      await load();
      onChanged?.();
    } catch (err) {
      setNotice(extractApiError(err, 'Connexion impossible.'));
    } finally {
      setBusy(false);
    }
  }

  async function cut() {
    setBusy(true);
    setNotice(null);
    try {
      await storesApi.setDeliveryConnection(storeId, false);
      setNotice('Livraison coupée. Les commandes ne partent plus chez MogaDelivery.');
      await load();
      onChanged?.();
    } catch (err) {
      setNotice(extractApiError(err, 'Impossible de couper la livraison.'));
    } finally {
      setBusy(false);
    }
  }

  async function retryOrder() {
    if (!status?.failedOrder) return;
    setBusy(true);
    setNotice(null);
    try {
      await storesApi.dispatchOrder(storeId, status.failedOrder.orderId, { retry: true });
      setNotice(`Commande ${status.failedOrder.orderNumber} renvoyée.`);
      await load();
    } catch (err) {
      setNotice(extractApiError(err, 'Renvoi impossible.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-4">
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Truck className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">Livraison MogaDelivery</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Un bouton suffit. La référence produit est ajoutée toute seule si elle manque.
          </p>
        </div>
      </div>

      <div className={cn('rounded-lg border px-3 py-2 text-xs', copy.tone)}>
        <div className="font-semibold">{copy.label}</div>
        <p className="mt-0.5">{link === 'error' && status?.lastError ? status.lastError : copy.text}</p>
      </div>

      {!countryOk && (
        <p className="text-xs text-amber-800">
          Pays manquant.{' '}
          <Link href={`/dashboard/stores/${storeId}?block=identity`} className="font-medium underline">
            Renseigne-le dans Identité
          </Link>
          .
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {link === 'ready' ? (
          <Button type="button" variant="outline" onClick={cut} disabled={busy} className="gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Power className="h-4 w-4" />}
            Couper la livraison
          </Button>
        ) : (
          <Button type="button" onClick={activate} disabled={busy || !countryOk} className="gap-2">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Truck className="h-4 w-4" />}
            {link === 'off' ? 'Activer la livraison' : 'Réessayer'}
          </Button>
        )}
      </div>

      {status?.failedOrder && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-xs text-rose-900">
          <div className="font-semibold">Commande {status.failedOrder.orderNumber}</div>
          <p className="mt-0.5">{status.failedOrder.error}</p>
          <Button type="button" size="sm" variant="outline" onClick={retryOrder} disabled={busy} className="mt-2 gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" />
            Renvoyer
          </Button>
        </div>
      )}

      {notice && <p className="text-xs font-medium text-foreground">{notice}</p>}

      <p className="text-[11px] text-muted-foreground">
        L’adresse d’enlèvement se règle dans{' '}
        <Link href={`/dashboard/stores/${storeId}?block=delivery`} className="font-medium underline">
          Boutique → Livraison
        </Link>
        .
      </p>
    </div>
  );
}
