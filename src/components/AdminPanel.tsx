import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Flag,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  adminDeleteComment,
  adminDeleteItem,
  adminFetchItems,
  adminUpdateStatus,
} from '../lib/api';
import { REFRESH_INTERVAL_MS } from '../lib/constants';
import {
  copyToClipboard,
  exportAdminCsv,
  formatDisplayDate,
  sanitizeImageUrl,
  timeAgo,
} from '../lib/utils';
import type { AdminItem, ItemStatus, ToastKind } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemImage } from './ItemImage';
import { PhotoLightbox } from './PhotoLightbox';
import { AdminSkeletonList } from './Skeletons';
import { Wordmark } from './Wordmark';

interface AdminPanelProps {
  adminKey: string;
  initialItems: AdminItem[];
  isOnline: boolean;
  onLogout: () => void;
  onToast: (kind: ToastKind, text: string) => void;
}

type StatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
type TypeFilter = 'all' | 'lost' | 'found';
type SortOption = 'reported' | 'newest' | 'oldest' | 'likes' | 'comments';

type DeleteTarget =
  | { kind: 'item'; id: string; title: string }
  | { kind: 'comment'; id: string; itemTitle: string; author: string };

export function AdminPanel({
  adminKey,
  initialItems,
  isOnline,
  onLogout,
  onToast,
}: AdminPanelProps) {
  const [items, setItems] = useState<AdminItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [statFilter, setStatFilter] = useState<StatFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('reported');
  const [search, setSearch] = useState('');

  const [statusBusyMap, setStatusBusyMap] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; alt: string } | null>(null);

  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const itemsCountRef = useRef(initialItems.length);

  useEffect(() => {
    itemsCountRef.current = items.length;
  }, [items.length]);

  const loadAdminItems = useCallback(
    async (opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      const myReqId = ++requestIdRef.current;

      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) {
        if (itemsCountRef.current === 0) setLoading(true);
        else setRefreshing(true);
      }

      const res = await adminFetchItems(adminKey, controller.signal);

      // Ignore stale responses
      if (myReqId !== requestIdRef.current) return;

      if (!res.ok) {
        if (res.error !== 'Request cancelled.') {
          setError(res.error || 'Could not load admin items.');
          if (silent) onToast('error', res.error || 'Refresh failed.');
        }
        setLoading(false);
        setRefreshing(false);
        return;
      }

      setItems(res.items || []);
      setError(null);
      setLoading(false);
      setRefreshing(false);
    },
    [adminKey, onToast],
  );

  // 30-second auto-refresh only while tab is visible
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void loadAdminItems({ silent: true });
      }
    }, REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void loadAdminItems({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      abortRef.current?.abort();
    };
  }, [loadAdminItems]);

  const stats = useMemo(() => {
    let reported = 0;
    let open = 0;
    let returned = 0;
    let hidden = 0;
    let comments = 0;
    for (const item of items) {
      if (item.flags > 0) reported += 1;
      if (item.status === 'open') open += 1;
      else if (item.status === 'returned') returned += 1;
      else if (item.status === 'hidden') hidden += 1;
      comments += item.comments.length;
    }
    return { total: items.length, reported, open, returned, hidden, comments };
  }, [items]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = items.filter((item) => {
      if (statFilter === 'reported' && item.flags <= 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;

      if (q) {
        const commentsText = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId || ''}`)
          .join(' ');
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.name} ${item.email} ${item.phone} ${item.studentId} ${commentsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return filtered.slice().sort((a, b) => {
      if (sortBy === 'reported') {
        if (b.flags !== a.flags) return b.flags - a.flags;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'likes') {
        return b.likes - a.likes;
      }
      return b.comments.length - a.comments.length;
    });
  }, [items, statFilter, typeFilter, search, sortBy]);

  const handleCopyStudentId = async (uniqueKey: string, studentId: string) => {
    if (!studentId) return;
    const ok = await copyToClipboard(studentId);
    if (ok) {
      setCopiedKey(uniqueKey);
      onToast('success', `Copied ${studentId}`);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === uniqueKey ? null : curr));
      }, 1800);
    } else {
      onToast('error', 'Could not copy to clipboard.');
    }
  };

  const handleStatusChange = async (item: AdminItem, nextStatus: ItemStatus) => {
    if (item.status === nextStatus || statusBusyMap[item.id]) return;
    setStatusBusyMap((prev) => ({ ...prev, [item.id]: true }));
    const prevStatus = item.status;

    setItems((curr) =>
      curr.map((it) => (it.id === item.id ? { ...it, status: nextStatus } : it)),
    );

    try {
      const res = await adminUpdateStatus(adminKey, item.id, nextStatus);
      if (!res.ok) {
        setItems((curr) =>
          curr.map((it) => (it.id === item.id ? { ...it, status: prevStatus } : it)),
        );
        onToast('error', res.error || 'Could not update status.');
        return;
      }
      onToast('success', `Status updated to ${nextStatus}.`);
    } finally {
      setStatusBusyMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      if (deleteTarget.kind === 'item') {
        const res = await adminDeleteItem(adminKey, deleteTarget.id);
        if (!res.ok) {
          onToast('error', res.error || 'Could not delete post.');
          return;
        }
        setItems((curr) => curr.filter((it) => it.id !== deleteTarget.id));
        onToast('success', 'Post deleted.');
      } else {
        const res = await adminDeleteComment(adminKey, deleteTarget.id);
        if (!res.ok) {
          onToast('error', res.error || 'Could not delete comment.');
          return;
        }
        setItems((curr) =>
          curr.map((it) => ({
            ...it,
            comments: it.comments.filter((c) => c.id !== deleteTarget.id),
          })),
        );
        onToast('success', 'Comment deleted.');
      }
      setDeleteTarget(null);
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredAndSorted.length === 0) {
      onToast('info', 'No records to export.');
      return;
    }
    exportAdminCsv(filteredAndSorted);
    onToast('success', `Exported ${filteredAndSorted.length} rows to CSV.`);
  };

  const statCards: { key: StatFilter; label: string; value: number; tone: string }[] = [
    { key: 'all', label: 'Total', value: stats.total, tone: 'text-ink' },
    { key: 'reported', label: 'Reported', value: stats.reported, tone: 'text-danger' },
    { key: 'open', label: 'Open', value: stats.open, tone: 'text-steel' },
    { key: 'returned', label: 'Returned', value: stats.returned, tone: 'text-success' },
    { key: 'hidden', label: 'Hidden', value: stats.hidden, tone: 'text-ink-secondary' },
    { key: 'comments', label: 'Comments', value: stats.comments, tone: 'text-coral-ink' },
  ];

  return (
    <div className="min-h-screen bg-canvas pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Wordmark tone="dark" size="sm" />
            <span className="hidden sm:inline text-sm text-ink-muted whitespace-nowrap">
              · Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => void loadAdminItems()}
              aria-label="Refresh admin list"
              className="min-h-[44px] min-w-[44px] sm:px-3.5 rounded-xl bg-slate-100 text-ink text-xs font-semibold hover:bg-slate-200 transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-steel text-white text-xs font-semibold hover:bg-steel-dark transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-3.5 rounded-xl bg-steel-soft text-steel-ink text-xs font-semibold hover:bg-danger hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {!isOnline && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl bg-coral-soft text-coral-ink px-4 py-3 text-sm font-medium"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You are offline. Changes require an active connection.</span>
          </div>
        )}

        {/* Clickable Stat Cards */}
        <section
          aria-label="Moderation statistics"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
        >
          {statCards.map((card) => {
            const active = statFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatFilter(active && card.key !== 'all' ? 'all' : card.key)}
                aria-pressed={active}
                className={`min-h-[84px] rounded-[20px] p-4 text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-steel text-white shadow-(--shadow-card-hover)'
                    : 'bg-surface text-ink shadow-(--shadow-card) hover:shadow-(--shadow-card-hover)'
                }`}
              >
                <span
                  className={`block text-xs font-medium ${
                    active ? 'text-white/80' : 'text-ink-muted'
                  }`}
                >
                  {card.label}
                </span>
                <span
                  className={`block mt-1.5 text-2xl font-bold tabular-nums leading-none ${
                    active ? 'text-white' : card.tone
                  }`}
                >
                  {card.value}
                </span>
              </button>
            );
          })}
        </section>

        {/* Search, Type & Sort Controls */}
        <section className="bg-surface rounded-[24px] p-4 shadow-(--shadow-card) flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="h-[18px] w-[18px] text-ink-muted pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, student ID, email, location, comments..."
              aria-label="Search admin items"
              className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-canvas border border-slate-200 text-sm text-ink placeholder:text-ink-muted focus:bg-white focus:border-steel"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="min-h-[44px] min-w-[44px] absolute right-0 top-1/2 -translate-y-1/2 rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100" role="group" aria-label="Filter by type">
              {(['all', 'lost', 'found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    typeFilter === t
                      ? 'bg-white text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort posts"
              className="min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-xs sm:text-sm font-medium text-ink"
            >
              <option value="reported">Reported first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="likes">Most liked</option>
              <option value="comments">Most comments</option>
            </select>
          </div>
        </section>

        {/* Results */}
        {loading ? (
          <AdminSkeletonList count={4} />
        ) : error && items.length === 0 ? (
          <div className="bg-surface rounded-[24px] p-8 text-center shadow-(--shadow-card)">
            <p className="text-base font-semibold text-ink">Failed to load items</p>
            <p className="mt-1.5 text-sm text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={() => void loadAdminItems()}
              className="mt-4 min-h-[44px] px-5 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="bg-surface rounded-[24px] p-8 text-center shadow-(--shadow-card)">
            <p className="text-base font-semibold text-ink">No matching records</p>
            <p className="mt-1 text-sm text-ink-secondary">
              Try changing the active stat filter, type filter, or search query.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-ink-muted tabular-nums px-1">
              Showing {filteredAndSorted.length} of {items.length} posts
            </p>

            {filteredAndSorted.map((item) => {
              const safePhoto = sanitizeImageUrl(item.photo);
              const postCopyKey = `post-${item.id}`;
              const statusBusy = Boolean(statusBusyMap[item.id]);

              return (
                <article
                  key={item.id}
                  className="bg-surface rounded-[24px] p-4 sm:p-6 shadow-(--shadow-card) space-y-4"
                >
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Thumbnail with photo zoom */}
                    <div className="relative w-full md:w-36 h-44 md:h-32 rounded-2xl overflow-hidden shrink-0 bg-slate-100">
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
                          onClick={() => setZoomPhoto({ src: safePhoto, alt: item.title })}
                          aria-label={`Zoom photo for ${item.title}`}
                          className="min-h-[44px] min-w-[44px] absolute bottom-2 right-2 rounded-xl bg-slate-900/65 text-white hover:bg-slate-900/85 flex items-center justify-center backdrop-blur-sm cursor-pointer"
                        >
                          <ZoomIn className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            item.type === 'found'
                              ? 'bg-coral text-white'
                              : 'bg-steel text-white'
                          }`}
                        >
                          {item.type === 'found' ? 'Found' : 'Lost'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            item.status === 'returned'
                              ? 'bg-success-soft text-success'
                              : item.status === 'hidden'
                                ? 'bg-slate-200 text-ink-secondary'
                                : 'bg-steel-soft text-steel-ink'
                          }`}
                        >
                          {item.status === 'returned'
                            ? 'Returned'
                            : item.status === 'hidden'
                              ? 'Hidden'
                              : 'Open'}
                        </span>
                        {item.flags > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-danger text-white inline-flex items-center gap-1 tabular-nums">
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            {item.flags} {item.flags === 1 ? 'report' : 'reports'}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-2 text-base sm:text-lg font-bold text-ink leading-snug break-words">
                        {item.title}
                      </h2>
                      <p className="mt-1 text-xs sm:text-[13px] text-ink-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span>{item.location}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatDisplayDate(item.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{timeAgo(item.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.likes} likes</span>
                      </p>

                      <p className="mt-2 text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
                        {item.description}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-secondary">
                        <span>
                          Poster: <strong className="text-ink font-medium">{item.name}</strong>
                        </span>
                        <span className="break-all">{item.email}</span>
                        {item.phone && <span className="tabular-nums">{item.phone}</span>}
                        {item.type === 'found' && (
                          <span>
                            {item.holding === 'submitted'
                              ? `Submitted: ${item.place}, ${item.department}`
                              : 'With finder'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Admin controls column */}
                    <div className="flex flex-col gap-2.5 md:w-56 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                      {/* Student ID + Copy */}
                      <div className="rounded-xl bg-canvas px-3 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="block text-[11px] text-ink-muted">Student ID</span>
                          <span className="block text-sm font-semibold font-mono text-ink truncate tabular-nums">
                            {item.studentId || '—'}
                          </span>
                        </div>
                        {item.studentId && (
                          <button
                            type="button"
                            onClick={() => void handleCopyStudentId(postCopyKey, item.studentId)}
                            aria-label={`Copy student ID ${item.studentId}`}
                            className="min-h-[40px] min-w-[40px] rounded-lg bg-white hover:bg-steel-soft text-steel flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                          >
                            {copiedKey === postCopyKey ? (
                              <Check className="h-4 w-4 text-success" aria-hidden="true" />
                            ) : (
                              <Copy className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Status Switcher */}
                      <div>
                        <label htmlFor={`status-${item.id}`} className="sr-only">
                          Status for {item.title}
                        </label>
                        <select
                          id={`status-${item.id}`}
                          value={item.status}
                          disabled={statusBusy}
                          onChange={(e) =>
                            void handleStatusChange(item, e.target.value as ItemStatus)
                          }
                          className="w-full min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-sm font-medium text-ink disabled:opacity-60"
                        >
                          <option value="open">Status: Open</option>
                          <option value="returned">Status: Returned</option>
                          <option value="hidden">Status: Hidden</option>
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setDeleteTarget({ kind: 'item', id: item.id, title: item.title })
                        }
                        className="min-h-[44px] px-4 rounded-xl bg-danger-soft text-danger text-xs font-semibold hover:bg-danger hover:text-white transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Delete post
                      </button>
                    </div>
                  </div>

                  {/* Comments moderation list */}
                  {item.comments.length > 0 && (
                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-semibold text-ink-secondary flex items-center gap-1.5 mb-2.5 tabular-nums">
                        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Comments ({item.comments.length})
                      </p>
                      <ul className="space-y-2">
                        {item.comments.map((comment) => {
                          const cCopyKey = `comment-${comment.id}`;
                          return (
                            <li
                              key={comment.id}
                              className="rounded-2xl bg-canvas px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3"
                            >
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                                  <strong className="text-ink font-semibold">{comment.name}</strong>
                                  <span className="text-ink-muted tabular-nums">
                                    {timeAgo(comment.createdAt)}
                                  </span>
                                  {comment.studentId && (
                                    <span className="font-mono text-steel-ink font-medium inline-flex items-center gap-1">
                                      {comment.studentId}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void handleCopyStudentId(cCopyKey, comment.studentId || '')
                                        }
                                        aria-label={`Copy student ID ${comment.studentId}`}
                                        className="min-h-[32px] min-w-[32px] rounded-md hover:bg-white inline-flex items-center justify-center text-steel cursor-pointer"
                                      >
                                        {copiedKey === cCopyKey ? (
                                          <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                                        ) : (
                                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        )}
                                      </button>
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-sm text-ink-secondary whitespace-pre-wrap break-words">
                                  {comment.text}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    kind: 'comment',
                                    id: comment.id,
                                    itemTitle: item.title,
                                    author: comment.name,
                                  })
                                }
                                aria-label={`Delete comment by ${comment.name}`}
                                className="min-h-[44px] px-3 rounded-xl text-danger hover:bg-danger-soft text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 self-end sm:self-center cursor-pointer transition-colors"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                Delete
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={deleteTarget?.kind === 'comment' ? 'Delete this comment?' : 'Delete this post?'}
        description={
          deleteTarget?.kind === 'comment'
            ? `Permanently delete the comment by "${deleteTarget.author}" on "${deleteTarget.itemTitle}"?`
            : deleteTarget
              ? `Permanently delete "${deleteTarget.title}", its photo, and all comments? This cannot be undone.`
              : ''
        }
        confirmLabel="Delete permanently"
        tone="danger"
        busy={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleteBusy) setDeleteTarget(null);
        }}
      />

      {zoomPhoto && (
        <PhotoLightbox
          src={zoomPhoto.src}
          alt={zoomPhoto.alt}
          onClose={() => setZoomPhoto(null)}
        />
      )}
    </div>
  );
}
