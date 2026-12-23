import { Heart, MessageCircle, Share2 } from 'lucide-react';
import type { Item } from '../types';
import { timeAgo } from '../lib/utils';
import { ItemImage } from './ItemImage';

interface FeedCardProps {
  item: Item;
  likeBusy: boolean;
  onLike: (item: Item) => void;
  onOpenDetails: (item: Item, focusComments?: boolean) => void;
  onShare: (item: Item) => void;
}

export function FeedCard({
  item,
  likeBusy,
  onLike,
  onOpenDetails,
  onShare,
}: FeedCardProps) {
  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';

  return (
    <article className="bg-surface rounded-[24px] overflow-hidden shadow-(--shadow-card) hover:shadow-(--shadow-card-hover) transition-shadow duration-200 flex flex-col">
      <button
        type="button"
        onClick={() => onOpenDetails(item, false)}
        className="relative block w-full aspect-[4/3] overflow-hidden text-left group cursor-pointer focus-visible:outline-offset-[-2px]"
        aria-label={`View details for ${item.title}`}
      >
        <ItemImage
          src={item.photo}
          alt={item.title}
          category={item.category}
          type={item.type}
          className="w-full h-full"
          imgClassName="group-hover:scale-[1.03] transition-transform duration-300"
        />

        <div className="absolute inset-x-0 top-0 p-3 flex items-start justify-between gap-2 bg-gradient-to-b from-slate-900/35 via-slate-900/10 to-transparent">
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold tracking-tight shadow-sm ${
              isFound ? 'bg-coral text-white' : 'bg-steel text-white'
            }`}
          >
            {isFound ? 'Found' : 'Lost'}
          </span>

          {isReturned && (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-success text-white shadow-sm">
              Returned
            </span>
          )}
        </div>
      </button>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        <button
          type="button"
          onClick={() => onOpenDetails(item, false)}
          className="text-left group cursor-pointer"
        >
          <h3 className="text-base sm:text-[17px] font-semibold text-ink leading-snug line-clamp-2 group-hover:text-steel transition-colors">
            {item.title}
          </h3>
        </button>

        <p className="mt-1.5 text-xs sm:text-[13px] text-ink-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>{item.location}</span>
          <span aria-hidden="true">·</span>
          <span>{item.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{timeAgo(item.createdAt)}</span>
        </p>

        {item.description && (
          <p className="mt-2.5 text-sm text-ink-secondary leading-relaxed line-clamp-2">
            {item.description}
          </p>
        )}

        <div className="mt-auto pt-4">
          <div className="pt-3 flex items-center gap-1 border-t border-slate-100">
          <button
            type="button"
            disabled={likeBusy}
            onClick={() => onLike(item)}
            aria-label={item.liked ? 'Unlike post' : 'Like post'}
            aria-pressed={item.liked}
            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
              item.liked
                ? 'bg-coral-soft text-coral-ink'
                : 'text-ink-secondary hover:bg-slate-100 hover:text-ink'
            }`}
          >
            <Heart
              className={`h-[18px] w-[18px] ${item.liked ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            <span className="tabular-nums">{item.likes}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDetails(item, true)}
            aria-label={`Comments (${item.comments.length})`}
            className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-secondary hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
          >
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="tabular-nums">{item.comments.length}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(item)}
            aria-label={`Share ${item.title}`}
            className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-ink-secondary hover:bg-slate-100 hover:text-ink transition-colors cursor-pointer"
          >
            <Share2 className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onOpenDetails(item, false)}
            className="ml-auto min-h-[44px] px-4 rounded-xl bg-steel-soft text-steel-ink text-xs font-semibold hover:bg-steel hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Details
          </button>
          </div>
        </div>
      </div>
    </article>
  );
}
