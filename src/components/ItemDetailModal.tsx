import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Flag,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Share2,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { addComment, notifyPoster, reportItem, resolveItem } from '../lib/api';
import { POSTER_NAME_KEY } from '../lib/constants';
import {
  buildMailtoHref,
  findPossibleMatches,
  formatDisplayDate,
  isValidEmail,
  isValidPin,
  sanitizeImageUrl,
  timeAgo,
} from '../lib/utils';
import type { Item, ToastKind } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemImage } from './ItemImage';
import { PhotoLightbox } from './PhotoLightbox';

interface ItemDetailModalProps {
  item: Item;
  allItems: Item[];
  studentId: string;
  focusCommentsInitially?: boolean;
  likeBusy: boolean;
  onClose: () => void;
  onLike: (item: Item) => void;
  onShare: (item: Item) => void;
  onSelectItem: (item: Item) => void;
  onRefresh: () => Promise<void>;
  onToast: (kind: ToastKind, text: string) => void;
}

export function ItemDetailModal({
  item,
  allItems,
  studentId,
  focusCommentsInitially = false,
  likeBusy,
  onClose,
  onLike,
  onShare,
  onSelectItem,
  onRefresh,
  onToast,
}: ItemDetailModalProps) {
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);

  const [commentName, setCommentName] = useState(() => {
    try {
      return sessionStorage.getItem(POSTER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  const [activePanel, setActivePanel] = useState<'none' | 'notify' | 'resolve'>('none');

  const [notifyName, setNotifyName] = useState(() => {
    try {
      return sessionStorage.getItem(POSTER_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);

  const [resolvePin, setResolvePin] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);

  const [confirmReportOpen, setConfirmReportOpen] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const safePhoto = sanitizeImageUrl(item.photo);
  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';

  const matches = useMemo(
    () =>
      item.status === 'open'
        ? findPossibleMatches(allItems, {
            id: item.id,
            type: item.type,
            category: item.category,
            location: item.location,
            title: item.title,
          })
        : [],
    [allItems, item.id, item.type, item.category, item.location, item.title, item.status],
  );

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmReportOpen && !zoomOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, confirmReportOpen, zoomOpen]);

  useEffect(() => {
    if (focusCommentsInitially && commentInputRef.current) {
      window.setTimeout(() => {
        commentInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        commentInputRef.current?.focus();
      }, 150);
    }
  }, [focusCommentsInitially, item.id]);

  // Reset inline panel when switching to a different item via possible matches
  useEffect(() => {
    setActivePanel('none');
    setResolvePin('');
    setConfirmReportOpen(false);
  }, [item.id]);

  const handleAddComment = async (e: FormEvent) => {
    e.preventDefault();
    const name = commentName.trim();
    const text = commentText.trim();
    if (!name || !text) {
      onToast('error', 'Enter your name and comment.');
      return;
    }
    setCommentBusy(true);
    try {
      const res = await addComment(studentId, item.id, name, text);
      if (!res.ok) {
        onToast('error', res.error || 'Could not post comment.');
        return;
      }
      try {
        sessionStorage.setItem(POSTER_NAME_KEY, name);
      } catch {
        // Ignore storage errors
      }
      setCommentText('');
      onToast('success', 'Comment posted.');
      await onRefresh();
    } finally {
      setCommentBusy(false);
    }
  };

  const handleNotifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    const email = notifyEmail.trim();
    const name = notifyName.trim() || 'A student';
    const text = notifyMessage.trim() || 'Please contact me regarding this post.';

    if (!isValidEmail(email)) {
      onToast('error', 'Enter a valid email address.');
      return;
    }

    setNotifyBusy(true);
    try {
      const res = await notifyPoster(studentId, item.id, name, email, text);
      if (!res.ok) {
        onToast('error', res.error || 'Could not send notification email.');
        return;
      }
      try {
        sessionStorage.setItem(POSTER_NAME_KEY, name);
      } catch {
        // Ignore storage errors
      }
      setNotifyMessage('');
      setActivePanel('none');
      onToast('success', 'Email notification sent to the poster.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleResolveSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const pin = resolvePin.trim();
    if (!isValidPin(pin)) {
      onToast('error', 'Enter the 4-digit PIN.');
      return;
    }
    setResolveBusy(true);
    try {
      const res = await resolveItem(studentId, item.id, pin);
      if (!res.ok) {
        onToast('error', res.error || 'Wrong PIN.');
        return;
      }
      setResolvePin('');
      setActivePanel('none');
      onToast('success', 'Marked as returned.');
      await onRefresh();
    } finally {
      setResolveBusy(false);
    }
  };

  const handleConfirmReport = async () => {
    setReportBusy(true);
    try {
      const res = await reportItem(studentId, item.id);
      if (!res.ok) {
        onToast('error', res.error || 'Could not report this post.');
        return;
      }
      setConfirmReportOpen(false);
      onToast('success', 'Post reported for admin review.');
    } finally {
      setReportBusy(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm sm:p-4 animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] glass-modal rounded-t-[28px] sm:rounded-[24px] shadow-(--shadow-sheet) flex flex-col overflow-hidden animate-slide-up">
          {/* Mobile drag handle */}
          <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
          </div>

          {/* Sticky modal header */}
          <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/70 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                  isFound ? 'bg-coral text-white' : 'bg-steel text-white'
                }`}
              >
                {isFound ? 'Found' : 'Lost'}
              </span>
              {isReturned && (
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-success text-white shrink-0">
                  Returned
                </span>
              )}
              <span className="text-xs text-ink-muted truncate tabular-nums">
                {timeAgo(item.createdAt)}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close item details"
              className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable content */}
          <div className="overflow-y-auto flex-1">
            {/* Hero image */}
            <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full bg-slate-100">
              <ItemImage
                src={item.photo}
                alt={item.title}
                category={item.category}
                type={item.type}
                className="w-full h-full"
              />
              {safePhoto && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom photo"
                  className="min-h-[44px] min-w-[44px] absolute bottom-3 right-3 rounded-xl bg-slate-900/65 text-white hover:bg-slate-900/80 transition-colors flex items-center justify-center backdrop-blur-sm cursor-pointer"
                >
                  <ZoomIn className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              {/* Title & core metadata */}
              <div>
                <h2
                  id="detail-modal-title"
                  className="text-xl sm:text-2xl font-bold text-ink leading-snug text-balance"
                >
                  {item.title}
                </h2>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-steel shrink-0" aria-hidden="true" />
                    {item.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-steel shrink-0" aria-hidden="true" />
                    {formatDisplayDate(item.date)}
                  </span>
                  <span>{item.category}</span>
                </div>
                <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-ink whitespace-pre-wrap break-words">
                  {item.description}
                </p>
              </div>

              {/* Holding info for Found items */}
              {isFound && (
                <div className="rounded-2xl bg-coral-soft p-4 flex items-start gap-3">
                  <Building2 className="h-5 w-5 text-coral shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-sm">
                    <p className="font-semibold text-coral-ink">Current location of item</p>
                    {item.holding === 'submitted' ? (
                      <p className="mt-0.5 text-ink">
                        Submitted at <span className="font-medium">{item.place || 'campus desk'}</span>
                        {item.department ? `, ${item.department}` : ''}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-ink">With finder</p>
                    )}
                  </div>
                </div>
              )}

              {/* Primary interactive actions */}
              <div className="flex flex-wrap gap-2">
                {item.email && (
                  <a
                    href={buildMailtoHref(item)}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark transition-colors inline-flex items-center gap-2"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    Email
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => setActivePanel(activePanel === 'notify' ? 'none' : 'notify')}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer ${
                    activePanel === 'notify'
                      ? 'bg-coral text-white'
                      : 'bg-coral-soft text-coral-ink hover:bg-[#FADFD7]'
                  }`}
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Notify
                </button>

                <button
                  type="button"
                  onClick={() => onShare(item)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 text-ink text-sm font-medium hover:bg-slate-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  Share
                </button>

                <button
                  type="button"
                  disabled={likeBusy}
                  onClick={() => onLike(item)}
                  aria-pressed={item.liked}
                  className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                    item.liked
                      ? 'bg-coral-soft text-coral-ink'
                      : 'bg-slate-100 text-ink hover:bg-slate-200'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${item.liked ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">{item.likes}</span>
                </button>

                {!isReturned && (
                  <button
                    type="button"
                    onClick={() => setActivePanel(activePanel === 'resolve' ? 'none' : 'resolve')}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer ${
                      activePanel === 'resolve'
                        ? 'bg-success text-white'
                        : 'bg-success-soft text-success hover:bg-[#D8EFE2]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Mark as returned
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmReportOpen(true)}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 text-danger text-sm font-medium hover:bg-danger-soft transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  Report post
                </button>
              </div>

              {/* Inline Notify Form */}
              {activePanel === 'notify' && (
                <form
                  onSubmit={handleNotifySubmit}
                  className="rounded-2xl bg-canvas p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      Email notification to poster
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActivePanel('none')}
                      className="text-xs font-medium text-ink-muted hover:text-ink min-h-[36px] px-2 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="notify-name" className="block text-xs font-medium text-ink-secondary mb-1">
                        Your name
                      </label>
                      <input
                        id="notify-name"
                        type="text"
                        value={notifyName}
                        onChange={(e) => setNotifyName(e.target.value)}
                        placeholder="Your name"
                        disabled={notifyBusy}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink"
                      />
                    </div>
                    <div>
                      <label htmlFor="notify-email" className="block text-xs font-medium text-ink-secondary mb-1">
                        Your email *
                      </label>
                      <input
                        id="notify-email"
                        type="email"
                        required
                        value={notifyEmail}
                        onChange={(e) => setNotifyEmail(e.target.value)}
                        placeholder="you@campus.edu"
                        disabled={notifyBusy}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="notify-msg" className="block text-xs font-medium text-ink-secondary mb-1">
                      Message
                    </label>
                    <textarea
                      id="notify-msg"
                      rows={3}
                      maxLength={500}
                      value={notifyMessage}
                      onChange={(e) => setNotifyMessage(e.target.value)}
                      placeholder="Share how they can reach you or verify the item."
                      disabled={notifyBusy}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-ink resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={notifyBusy}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-coral text-white text-sm font-semibold hover:bg-coral-dark transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {notifyBusy ? 'Sending...' : 'Send notification'}
                  </button>
                </form>
              )}

              {/* Inline Mark as Returned PIN Form */}
              {activePanel === 'resolve' && !isReturned && (
                <form
                  onSubmit={handleResolveSubmit}
                  className="rounded-2xl bg-success-soft p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      Mark as returned with 4-digit PIN
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActivePanel('none')}
                      className="text-xs font-medium text-ink-muted hover:text-ink min-h-[36px] px-2 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <p className="text-xs text-ink-secondary">
                    Enter the 4-digit PIN created when this post was submitted.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={resolvePin}
                      onChange={(e) => setResolvePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="4-digit PIN"
                      disabled={resolveBusy}
                      aria-label="4-digit PIN"
                      className="sm:w-44 min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm font-medium tracking-[0.25em] text-ink tabular-nums"
                    />
                    <button
                      type="submit"
                      disabled={resolveBusy || resolvePin.length !== 4}
                      className="min-h-[44px] px-5 py-2.5 rounded-xl bg-success text-white text-sm font-semibold hover:bg-[#226246] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {resolveBusy ? 'Updating...' : 'Confirm returned'}
                    </button>
                  </div>
                </form>
              )}

              {/* Poster details (NO student IDs ever shown!) */}
              <section className="pt-5 border-t border-slate-200/70">
                <h3 className="text-sm font-semibold text-ink mb-3">Contact poster</h3>
                <div className="space-y-2 text-sm text-ink-secondary">
                  <p className="flex items-center gap-2.5 text-ink font-medium">
                    <User className="h-4 w-4 text-steel shrink-0" aria-hidden="true" />
                    <span>{item.name}</span>
                  </p>
                  {item.email && (
                    <p className="flex items-center gap-2.5 break-all">
                      <Mail className="h-4 w-4 text-steel shrink-0" aria-hidden="true" />
                      <a
                        href={buildMailtoHref(item)}
                        className="text-steel hover:underline underline-offset-2"
                      >
                        {item.email}
                      </a>
                    </p>
                  )}
                  {item.phone && (
                    <p className="flex items-center gap-2.5 tabular-nums">
                      <Phone className="h-4 w-4 text-steel shrink-0" aria-hidden="true" />
                      <a
                        href={`tel:${item.phone}`}
                        className="text-steel hover:underline underline-offset-2"
                      >
                        {item.phone}
                      </a>
                    </p>
                  )}
                </div>
              </section>

              {/* Possible Matches */}
              {matches.length > 0 && (
                <section className="pt-5 border-t border-slate-200/70">
                  <h3 className="text-sm font-semibold text-ink mb-3">Possible matches</h3>
                  <div className="space-y-2.5">
                    {matches.map((m) => (
                      <button
                        key={m.item.id}
                        type="button"
                        onClick={() => onSelectItem(m.item)}
                        className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-canvas hover:bg-steel-soft transition-colors text-left cursor-pointer"
                      >
                        <ItemImage
                          src={m.item.photo}
                          alt={m.item.title}
                          category={m.item.category}
                          type={m.item.type}
                          compact
                          className="w-14 h-14 rounded-xl shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-ink truncate">{m.item.title}</p>
                          <p className="text-xs text-ink-muted truncate mt-0.5">
                            {m.item.type === 'found' ? 'Found' : 'Lost'} · {m.item.location}
                            {m.sameLocation ? ' · Same location' : ''}
                            {m.sharedWords.length > 0
                              ? ` · Matches: ${m.sharedWords.join(', ')}`
                              : ''}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-steel tabular-nums shrink-0 pr-1">
                          Score {m.score}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Comments (plain text only, NO student IDs!) */}
              <section className="pt-5 border-t border-slate-200/70">
                <h3 className="text-sm font-semibold text-ink flex items-center gap-2 mb-3">
                  <MessageCircle className="h-4 w-4 text-steel" aria-hidden="true" />
                  Comments
                  <span className="text-xs font-medium text-ink-muted tabular-nums">
                    ({item.comments.length})
                  </span>
                </h3>

                {item.comments.length === 0 ? (
                  <p className="text-sm text-ink-muted py-2">
                    No comments yet. Add a tip or question below.
                  </p>
                ) : (
                  <ul className="space-y-3 mb-5">
                    {item.comments.map((comment) => (
                      <li key={comment.id} className="rounded-2xl bg-canvas px-4 py-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-ink truncate">
                            {comment.name}
                          </span>
                          <span className="text-xs text-ink-muted tabular-nums shrink-0">
                            {timeAgo(comment.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-ink-secondary whitespace-pre-wrap break-words leading-relaxed">
                          {comment.text}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}

                <form onSubmit={handleAddComment} className="space-y-2.5">
                  <input
                    type="text"
                    value={commentName}
                    onChange={(e) => setCommentName(e.target.value)}
                    placeholder="Your name"
                    maxLength={80}
                    disabled={commentBusy}
                    aria-label="Your name"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink"
                  />
                  <textarea
                    ref={commentInputRef}
                    rows={2}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Write a comment or helpful clue..."
                    maxLength={500}
                    disabled={commentBusy}
                    aria-label="Comment text"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-ink resize-none"
                  />
                  <button
                    type="submit"
                    disabled={commentBusy}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {commentBusy ? 'Posting...' : 'Post comment'}
                  </button>
                </form>
              </section>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReportOpen}
        title="Report this post?"
        description="Flag this listing if it contains spam, offensive content, or misleading information. An admin will review it."
        confirmLabel="Report post"
        tone="danger"
        busy={reportBusy}
        onConfirm={handleConfirmReport}
        onCancel={() => setConfirmReportOpen(false)}
      />

      {zoomOpen && safePhoto && (
        <PhotoLightbox
          src={safePhoto}
          alt={item.title}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </>
  );
}
