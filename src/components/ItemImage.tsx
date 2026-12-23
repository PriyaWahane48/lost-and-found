import { useEffect, useState } from 'react';
import {
  Backpack,
  BookOpen,
  CreditCard,
  KeyRound,
  Package,
  Shirt,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { ItemType } from '../types';
import { sanitizeImageUrl } from '../lib/utils';

interface ItemImageProps {
  src: string;
  alt: string;
  category: string;
  type: ItemType;
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

function CategoryGlyph({ category, className }: { category: string; className?: string }) {
  const key = category.toLowerCase();
  if (key.includes('electronic')) return <Smartphone className={className} aria-hidden="true" />;
  if (key.includes('id')) return <CreditCard className={className} aria-hidden="true" />;
  if (key.includes('key')) return <KeyRound className={className} aria-hidden="true" />;
  if (key.includes('wallet')) return <Wallet className={className} aria-hidden="true" />;
  if (key.includes('book')) return <BookOpen className={className} aria-hidden="true" />;
  if (key.includes('cloth')) return <Shirt className={className} aria-hidden="true" />;
  if (key.includes('bag')) return <Backpack className={className} aria-hidden="true" />;
  return <Package className={className} aria-hidden="true" />;
}

export function ItemImage({
  src,
  alt,
  category,
  type,
  className = '',
  imgClassName = '',
  compact = false,
}: ItemImageProps) {
  const safeSrc = sanitizeImageUrl(src);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [safeSrc]);

  const showFallback = !safeSrc || failed;
  const fallbackBg =
    type === 'found'
      ? 'bg-gradient-to-br from-[#FDF0EC] via-[#F9E2DC] to-[#F4D5CC] text-coral'
      : 'bg-gradient-to-br from-[#EBF1F6] via-[#DCE6F0] to-[#CEDCEB] text-steel';

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {showFallback ? (
        <div
          className={`w-full h-full flex flex-col items-center justify-center gap-2 ${fallbackBg}`}
        >
          <CategoryGlyph
            category={category}
            className={compact ? 'h-6 w-6 opacity-80' : 'h-10 w-10 sm:h-12 sm:w-12 opacity-80'}
          />
          {!compact && (
            <span className="text-xs font-medium opacity-80 px-3 text-center truncate max-w-full">
              {category || 'No photo'}
            </span>
          )}
        </div>
      ) : (
        <>
          {!loaded && <div className="absolute inset-0 skeleton-pulse" aria-hidden="true" />}
          <img
            src={safeSrc}
            alt={alt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`w-full h-full object-cover transition-opacity duration-300 ${
              loaded ? 'opacity-100' : 'opacity-0'
            } ${imgClassName}`}
          />
        </>
      )}
    </div>
  );
}
