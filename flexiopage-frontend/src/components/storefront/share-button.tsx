'use client';

/**
 * Share CTA for product pages. Tries the native Web Share API first (opens
 * the OS share sheet on iOS/Android — WhatsApp, Messenger, SMS, Insta DM…).
 * Falls back to an inline popover with WhatsApp / Facebook / X / Email /
 * Copy link on desktop or any browser without navigator.share.
 *
 * Every shared URL gets UTM params so the seller can attribute organic
 * referrals in the dashboard (`utm_source=share`, `utm_medium=<channel>`).
 */

import { useEffect, useRef, useState } from 'react';
import { Share2, Copy, Mail, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  productName: string;
  productSlug: string;
  storeSlug: string;
  storeName?: string;
  price?: number;
  currency?: string;
  size?: 'sm' | 'md';
  className?: string;
}

type Channel = 'whatsapp' | 'facebook' | 'x' | 'telegram' | 'email' | 'copy';

function buildShareUrl(channel: Channel, origin: string, storeSlug: string, productSlug: string): string {
  const url = new URL(`${origin}/${storeSlug}/product/${productSlug}`);
  url.searchParams.set('utm_source', 'share');
  url.searchParams.set('utm_medium', channel);
  return url.toString();
}

function buildShareText(productName: string, storeName?: string): string {
  return storeName
    ? `Découvre « ${productName} » sur ${storeName}`
    : `Découvre « ${productName} »`;
}

export function ShareButton({
  productName,
  productSlug,
  storeSlug,
  storeName,
  size = 'md',
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mounted, setMounted] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!mounted) return;
    const origin = window.location.origin;
    const nativeUrl = buildShareUrl('copy', origin, storeSlug, productSlug);
    const text = buildShareText(productName, storeName);

    // Native share sheet — primary path on mobile. Resolves to all installed
    // apps (WhatsApp, Messenger, Instagram DM, SMS…). We bypass it on desktop
    // because Chrome/Firefox desktop stubs feel worse than our own modal.
    const isMobileLike = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobileLike && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: productName, text, url: nativeUrl });
        return;
      } catch (err) {
        // AbortError = user dismissed the sheet; stay silent and don't open the fallback.
        if ((err as DOMException)?.name === 'AbortError') return;
        // Any other failure (permission, unsupported) → fall through to our modal.
      }
    }
    setOpen(true);
  }

  async function copyLink() {
    const origin = window.location.origin;
    const url = buildShareUrl('copy', origin, storeSlug, productSlug);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard denied — fallback to prompt() so the visitor can at least
      // see the link and copy it manually.
      window.prompt('Copie le lien :', url);
    }
  }

  function openChannel(channel: Exclude<Channel, 'copy'>) {
    if (!mounted) return;
    const origin = window.location.origin;
    const url = buildShareUrl(channel, origin, storeSlug, productSlug);
    const text = buildShareText(productName, storeName);
    let target = '';
    switch (channel) {
      case 'whatsapp':
        target = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
        break;
      case 'facebook':
        target = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
        break;
      case 'x':
        target = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
        break;
      case 'telegram':
        target = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
        break;
      case 'email':
        target = `mailto:?subject=${encodeURIComponent(productName)}&body=${encodeURIComponent(`${text}\n\n${url}`)}`;
        break;
    }
    window.open(target, '_blank', 'noopener,noreferrer,width=600,height=640');
    setOpen(false);
  }

  const small = size === 'sm';
  const dim = small ? 'h-8 w-8' : 'h-11 w-11';
  const iconDim = small ? 'h-4 w-4' : 'h-5 w-5';

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onClick}
        aria-label="Partager ce produit"
        title="Partager ce produit"
        className={cn(
          'grid shrink-0 place-items-center rounded-full bg-white/90 text-slate-700 shadow-sm transition-all hover:bg-white hover:text-primary',
          dim,
          className
        )}
        style={{ backdropFilter: 'blur(4px)' }}
      >
        <Share2 className={iconDim} strokeWidth={2} />
      </button>

      {open && (
        <>
          {/* Mobile backdrop — desktop popover has its own outside-click handler. */}
          <div
            className="fixed inset-0 z-40 bg-black/40 sm:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Partager"
            className={cn(
              'z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl',
              // Mobile: anchored bottom sheet. Desktop: popover anchored to the button.
              'fixed bottom-0 left-0 right-0 rounded-b-none pb-safe sm:absolute sm:bottom-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-72 sm:rounded-2xl'
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="text-sm font-semibold text-slate-900">Partager à un ami</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-slate-100"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2 p-4">
              <ChannelTile color="#25D366" label="WhatsApp" onClick={() => openChannel('whatsapp')}>
                <WhatsAppIcon />
              </ChannelTile>
              <ChannelTile color="#1877F2" label="Facebook" onClick={() => openChannel('facebook')}>
                <FacebookIcon />
              </ChannelTile>
              <ChannelTile color="#0f172a" label="X" onClick={() => openChannel('x')}>
                <XIcon />
              </ChannelTile>
              <ChannelTile color="#229ED9" label="Telegram" onClick={() => openChannel('telegram')}>
                <TelegramIcon />
              </ChannelTile>
              <ChannelTile color="#64748b" label="Email" onClick={() => openChannel('email')}>
                <Mail className="h-5 w-5 text-white" />
              </ChannelTile>
              <ChannelTile
                color={copied ? '#10b981' : '#334155'}
                label={copied ? 'Copié !' : 'Copier'}
                onClick={copyLink}
              >
                {copied ? <Check className="h-5 w-5 text-white" /> : <Copy className="h-5 w-5 text-white" />}
              </ChannelTile>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function ChannelTile({
  color,
  label,
  children,
  onClick,
}: {
  color: string;
  label: string;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-1.5 rounded-xl p-2 transition-colors hover:bg-slate-50"
    >
      <span
        className="grid h-11 w-11 place-items-center rounded-full transition-transform group-hover:scale-105"
        style={{ backgroundColor: color }}
      >
        {children}
      </span>
      <span className="text-[11px] font-medium text-slate-700">{label}</span>
    </button>
  );
}

// ── Brand glyphs (inline SVG — avoids pulling extra deps / icon packs). ──

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="#fff">
      <path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-1 1.1-.2.2-.4.2-.7.1-.3-.1-1.2-.4-2.3-1.4-.8-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.5-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.5.1-.7.4-.3.3-1 1-.9 2.4.1 1.4 1 2.8 1.2 3 .1.2 2.1 3.3 5.2 4.6 2.5 1.1 3 .9 3.6.9.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4ZM12 2C6.5 2 2 6.5 2 12c0 1.8.5 3.5 1.3 4.9L2 22l5.3-1.3c1.3.7 2.9 1.1 4.7 1.1 5.5 0 10-4.5 10-10S17.5 2 12 2Z"/>
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="#fff">
      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95Z"/>
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="#fff">
      <path d="M18.244 2H21l-6.52 7.45L22 22h-6.89l-4.72-6.14L4.8 22H2l7.03-8.03L2 2h7.03l4.28 5.66L18.244 2Zm-1.21 18.4h1.75L7.04 3.5H5.17l11.86 16.9Z"/>
    </svg>
  );
}

function TelegramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5" fill="#fff">
      <path d="M21.9 4.3c-.3-.3-.7-.4-1.2-.2L2.9 11c-.6.2-.9.6-.9 1 0 .4.2.8.9 1l3.7 1.2 1.6 5c.1.4.4.6.7.7.3.1.7 0 .9-.3l2.5-2.5 4.5 3.3c.4.3 1 .2 1.3-.1.1-.1.2-.3.3-.5l2.6-14c.1-.4 0-.8-.3-1.1ZM9.4 15.5l-.6 4-.7-2.2L16 7.9 9.4 15.5Z"/>
    </svg>
  );
}
