import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Home,
  LogOut,
  PackageSearch,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { fetchItems, toggleLike } from '../lib/api';
import { CATEGORIES, LOCATIONS, PAGE_SIZE, REFRESH_INTERVAL_MS } from '../lib/constants';
import { timeAgo, toDateInputValue } from '../lib/utils';
import type { Item, ItemType, ToastKind } from '../types';
import { FeedCard } from './FeedCard';
import { ItemDetailModal } from './ItemDetailModal';
import { ItemImage } from './ItemImage';
import { ReportFormModal } from './ReportFormModal';
import { FeedSkeletonGrid } from './Skeletons';
import { Wordmark } from './Wordmark';

interface StudentHomeProps {
  studentId: string;
  isOnline: boolean;
  sharedItemId: string | null;
  onClearSharedItem: () => void;
  onShare: (item: Item) => void;
  onLogout: () => void;
  onToast: (kind: ToastKind, text: string) => void;
}

type StudentTab = 'home' | 'returned';
type TypeFilter = 'all' | 'lost' | 'found';
type StatusFilter = 'all' | 'open' | 'returned';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function StudentHome({
  studentId,
  isOnline,
  sharedItemId,
  onClearSharedItem,
  onShare,
  onLogout,
  onToast,
}: StudentHomeProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<StudentTab>('home');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [isScrolled, setIsScrolled] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [focusComments, setFocusComments] = useState(false);
  const [reportModalType, setReportModalType] = useState<ItemType | null>(null);
  const [likeBusyMap, setLikeBusyMap] = useState<Record<string, boolean>>({});

  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const itemsCountRef = useRef(0);
  const feedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    itemsCountRef.current = items.length;
  }, [items.length]);

  const loadItems = useCallback(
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

      const res = await fetchItems(studentId, controller.signal);

      // Ignore stale responses
      if (myReqId !== requestIdRef.current) return;

      if (!res.ok) {
        if (res.error !== 'Request cancelled.') {
          setError(res.error || 'Could not load items.');
          if (silent) {
            onToast('error', res.error || 'Could not refresh feed.');
          }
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
    [studentId, onToast],
  );

  // Initial load
  useEffect(() => {
    void loadItems();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadItems]);

  // 30-second refresh only while tab is visible
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void loadItems({ silent: true });
      }
    }, REFRESH_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void loadItems({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [loadItems]);

  // Smooth scroll listener for shrinking action cards & sticky filter bar
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setIsScrolled(window.scrollY > 140);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Open shared item #item-ID once loaded
  useEffect(() => {
    if (!sharedItemId || loading) return;
    const found = items.find((it) => it.id === sharedItemId);
    if (found) {
      setSelectedItemId(found.id);
      setFocusComments(false);
      onClearSharedItem();
    } else if (!error) {
      onToast('info', 'That shared item could not be found or is no longer available.');
      onClearSharedItem();
    }
  }, [sharedItemId, loading, items, error, onClearSharedItem, onToast]);

  // Reset pagination when filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [tab, search, typeFilter, categoryFilter, locationFilter, dateFilter, statusFilter]);

  const effectiveStatus: StatusFilter = tab === 'returned' ? 'returned' : statusFilter;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (effectiveStatus !== 'all' && item.status !== effectiveStatus) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && item.location !== locationFilter) return false;
      if (dateFilter && toDateInputValue(item.date) !== dateFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.name} ${item.place} ${item.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, search, typeFilter, effectiveStatus, categoryFilter, locationFilter, dateFilter]);

  const latestItems = useMemo(() => items.slice(0, 8), [items]);
  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );

  const selectedItem = useMemo(
    () => items.find((it) => it.id === selectedItemId) || null,
    [items, selectedItemId],
  );

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'all' ? 1 : 0) +
    (dateFilter ? 1 : 0) +
    (tab === 'home' && statusFilter !== 'all' ? 1 : 0);

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setDateFilter('');
    setStatusFilter('all');
  };

  const handleLike = async (item: Item) => {
    if (likeBusyMap[item.id]) return;
    setLikeBusyMap((prev) => ({ ...prev, [item.id]: true }));

    // Optimistic update with rollback on error
    const prevLiked = item.liked;
    const prevLikes = item.likes;
    setItems((current) =>
      current.map((it) =>
        it.id === item.id
          ? {
              ...it,
              liked: !prevLiked,
              likes: Math.max(0, prevLikes + (prevLiked ? -1 : 1)),
            }
          : it,
      ),
    );

    try {
      const res = await toggleLike(studentId, item.id);
      if (!res.ok) {
        setItems((current) =>
          current.map((it) =>
            it.id === item.id ? { ...it, liked: prevLiked, likes: prevLikes } : it,
          ),
        );
        onToast('error', res.error || 'Could not update like.');
      }
    } finally {
      setLikeBusyMap((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  const handleOpenDetails = (item: Item, withComments = false) => {
    setSelectedItemId(item.id);
    setFocusComments(withComments);
  };

  const scrollToFeed = () => {
    feedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-canvas pb-24 md:pb-12">
      {/* Desktop Top Navigation Bar (Clean 3-Zone Contract) */}
      <header className="hidden md:block sticky top-0 z-30 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wordmark tone="dark" size="sm" />
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-ink-secondary" aria-label="Primary">
            <button
              type="button"
              onClick={() => setTab('home')}
              className={`min-h-[44px] px-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'home'
                  ? 'text-steel-ink font-semibold underline decoration-steel decoration-2 underline-offset-8'
                  : 'hover:text-ink'
              }`}
            >
              Feed
            </button>
            <button
              type="button"
              onClick={() => setReportModalType('lost')}
              className="min-h-[44px] px-1 whitespace-nowrap shrink-0 hover:text-ink transition-colors cursor-pointer"
            >
              Report Lost
            </button>
            <button
              type="button"
              onClick={() => setReportModalType('found')}
              className="min-h-[44px] px-1 whitespace-nowrap shrink-0 hover:text-ink transition-colors cursor-pointer"
            >
              Report Found
            </button>
            <button
              type="button"
              onClick={() => setTab('returned')}
              className={`min-h-[44px] px-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === 'returned'
                  ? 'text-success font-semibold underline decoration-success decoration-2 underline-offset-8'
                  : 'hover:text-ink'
              }`}
            >
              Returned
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-steel-soft text-steel-ink text-xs font-semibold hover:bg-steel hover:text-white transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </header>

      {/* Rounded Blue Header with Greeting & Search */}
      <div className="md:max-w-7xl md:mx-auto md:px-6 lg:px-8 md:pt-6">
        <section className="bg-steel text-white rounded-b-[28px] md:rounded-[28px] px-4 pt-5 pb-6 sm:px-6 sm:pt-6 sm:pb-7 md:px-8 md:py-8 shadow-(--shadow-header)">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="md:hidden mb-3">
                <Wordmark tone="light" size="sm" />
              </div>
              <p className="text-xs sm:text-sm text-white/80 font-medium">{getGreeting()}</p>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-[-0.02em] leading-tight mt-0.5 text-balance">
                {tab === 'returned' ? 'Returned items' : 'Campus Lost & Found'}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={refreshing || loading}
                onClick={() => void loadItems()}
                aria-label="Refresh feed"
                className="min-h-[44px] min-w-[44px] rounded-xl bg-white/14 hover:bg-white/24 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-[18px] w-[18px] ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="md:hidden min-h-[44px] min-w-[44px] rounded-xl bg-white/14 hover:bg-white/24 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-5 relative max-w-2xl">
            <Search
              className="h-[18px] w-[18px] text-steel pointer-events-none absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items, locations, categories..."
              aria-label="Search lost and found items"
              className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-white text-ink text-sm placeholder:text-ink-muted shadow-sm focus-visible:outline-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="min-h-[44px] min-w-[44px] absolute right-1 top-1/2 -translate-y-1/2 rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl bg-coral-soft text-coral-ink px-4 py-3 text-sm font-medium"
          >
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You are offline. Showing the last loaded list until you reconnect.</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-6">
        {/* Category Chips */}
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap"
          role="group"
          aria-label="Filter by category"
        >
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`min-h-[40px] px-4 rounded-full text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-steel text-white shadow-sm'
                : 'bg-surface text-ink-secondary hover:text-ink shadow-xs'
            }`}
          >
            All categories
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
              className={`min-h-[40px] px-4 rounded-full text-xs sm:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-steel text-white font-semibold shadow-sm'
                  : 'bg-surface text-ink-secondary hover:text-ink shadow-xs'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Two Side-by-Side Action Cards: I Lost & I Found (smoothly shrink on scroll) */}
        {tab === 'home' && (
          <div
            className={`grid grid-cols-2 gap-3 sm:gap-5 transition-all duration-300 origin-top ${
              isScrolled ? 'scale-[0.94] opacity-85' : 'scale-100 opacity-100'
            }`}
          >
            <button
              type="button"
              onClick={() => setReportModalType('lost')}
              className="group bg-steel text-white rounded-[24px] p-4 sm:p-6 shadow-(--shadow-card) hover:shadow-(--shadow-card-hover) hover:bg-steel-dark active:scale-[0.99] transition-all text-left flex flex-col justify-between min-h-[118px] sm:min-h-[144px] cursor-pointer"
            >
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white/16 flex items-center justify-center">
                <PackageSearch className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-base sm:text-xl font-bold leading-tight">I Lost</span>
                <span className="block text-xs sm:text-sm text-white/80 mt-0.5 leading-snug">
                  Post a missing item
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setReportModalType('found')}
              className="group bg-coral text-white rounded-[24px] p-4 sm:p-6 shadow-(--shadow-card) hover:shadow-(--shadow-card-hover) hover:bg-coral-dark active:scale-[0.99] transition-all text-left flex flex-col justify-between min-h-[118px] sm:min-h-[144px] cursor-pointer"
            >
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-white/18 flex items-center justify-center">
                <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </div>
              <div className="mt-3">
                <span className="block text-base sm:text-xl font-bold leading-tight">I Found</span>
                <span className="block text-xs sm:text-sm text-white/85 mt-0.5 leading-snug">
                  Help return it fast
                </span>
              </div>
            </button>
          </div>
        )}

        {/* Latest Thumbnail Strip */}
        {tab === 'home' && !loading && latestItems.length > 0 && (
          <section aria-labelledby="latest-heading">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 id="latest-heading" className="text-base sm:text-lg font-bold text-ink">
                Latest
              </h2>
              <button
                type="button"
                onClick={() => {
                  clearFilters();
                  scrollToFeed();
                }}
                className="min-h-[44px] px-2 -mr-2 text-xs sm:text-sm font-semibold text-steel hover:text-steel-dark inline-flex items-center gap-0.5 cursor-pointer"
              >
                View all
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
              {latestItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenDetails(item, false)}
                  className="w-[140px] sm:w-[164px] shrink-0 bg-surface rounded-[20px] overflow-hidden shadow-(--shadow-card) hover:shadow-(--shadow-card-hover) transition-shadow text-left cursor-pointer"
                >
                  <div className="relative h-24 sm:h-28 w-full">
                    <ItemImage
                      src={item.photo}
                      alt={item.title}
                      category={item.category}
                      type={item.type}
                      compact
                      className="w-full h-full"
                    />
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[11px] font-semibold text-white ${
                        item.type === 'found' ? 'bg-coral' : 'bg-steel'
                      }`}
                    >
                      {item.type === 'found' ? 'Found' : 'Lost'}
                    </span>
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-semibold text-ink truncate">{item.title}</p>
                    <p className="text-[11px] text-ink-muted truncate mt-0.5 tabular-nums">
                      {timeAgo(item.createdAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sticky Filter Bar (compact on mobile, respects 15% sticky cap) */}
        <div
          className={`sticky top-0 md:top-16 z-20 -mx-4 px-4 sm:mx-0 sm:px-0 py-2 transition-all duration-200 ${
            isScrolled
              ? 'glass-bar border-b border-slate-200/70 sm:rounded-2xl sm:px-3 sm:shadow-sm'
              : ''
          }`}
        >
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {/* Segmented All / Lost / Found */}
            <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 shrink-0" role="group" aria-label="Filter by type">
              {(['all', 'lost', 'found'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-all cursor-pointer ${
                    typeFilter === t
                      ? t === 'found'
                        ? 'bg-coral text-white shadow-xs'
                        : t === 'lost'
                          ? 'bg-steel text-white shadow-xs'
                          : 'bg-white text-ink shadow-xs'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Desktop inline filter dropdowns */}
            <div className="hidden lg:flex items-center gap-2 ml-1">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-slate-200 text-xs font-medium text-ink"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-slate-200 text-xs font-medium text-ink"
              >
                <option value="all">All locations</option>
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-slate-200 text-xs font-medium text-ink tabular-nums"
              />

              {tab === 'home' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  aria-label="Filter by status"
                  className="min-h-[40px] px-3 rounded-xl bg-surface border border-slate-200 text-xs font-medium text-ink"
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="returned">Returned</option>
                </select>
              )}
            </div>

            {/* Mobile/Tablet filter drawer trigger */}
            <button
              type="button"
              onClick={() => setFiltersOpen((prev) => !prev)}
              aria-expanded={filtersOpen}
              className={`lg:hidden min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filtersOpen || activeFilterCount > 0
                  ? 'bg-steel-soft text-steel-ink'
                  : 'bg-surface text-ink-secondary shadow-xs'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-coral-ink hover:bg-coral-soft whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}

            <span className="ml-auto hidden sm:inline text-xs text-ink-muted tabular-nums whitespace-nowrap shrink-0">
              {filteredItems.length} {filteredItems.length === 1 ? 'post' : 'posts'}
            </span>
          </div>

          {/* Expanded mobile/tablet filter controls */}
          {filtersOpen && (
            <div className="lg:hidden mt-2.5 p-3.5 rounded-2xl bg-surface shadow-(--shadow-card) grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-sm text-ink"
              >
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-sm text-ink"
              >
                <option value="all">All locations</option>
                {LOCATIONS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-sm text-ink tabular-nums"
              />

              {tab === 'home' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  aria-label="Filter by status"
                  className="min-h-[44px] px-3 rounded-xl bg-canvas border border-slate-200 text-sm text-ink"
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="returned">Returned</option>
                </select>
              )}
            </div>
          )}
        </div>

        {/* Feed Section */}
        <section ref={feedRef} aria-label="Items feed" className="scroll-mt-24">
          {loading ? (
            <FeedSkeletonGrid count={6} />
          ) : error && items.length === 0 ? (
            <div className="bg-surface rounded-[24px] p-8 sm:p-12 text-center shadow-(--shadow-card)">
              <h2 className="text-lg font-bold text-ink">Unable to load reports</h2>
              <p className="mt-2 text-sm text-ink-secondary max-w-md mx-auto">{error}</p>
              <button
                type="button"
                onClick={() => void loadItems()}
                className="mt-5 min-h-[44px] px-6 py-2.5 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark transition-colors cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-surface rounded-[24px] p-8 sm:p-12 text-center shadow-(--shadow-card)">
              <h2 className="text-lg font-bold text-ink">
                {tab === 'returned' ? 'No returned items yet' : 'No matching posts'}
              </h2>
              <p className="mt-2 text-sm text-ink-secondary max-w-md mx-auto">
                {activeFilterCount > 0 || search
                  ? 'Try adjusting your search or clearing the active filters.'
                  : tab === 'returned'
                    ? 'Items marked as returned using their 4-digit PIN will appear here.'
                    : 'Be the first to report a lost or found item on campus.'}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {(activeFilterCount > 0 || search) && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 text-ink text-sm font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReportModalType('lost')}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-steel text-white text-sm font-semibold hover:bg-steel-dark transition-colors cursor-pointer"
                >
                  File a report
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {visibleItems.map((item) => (
                  <FeedCard
                    key={item.id}
                    item={item}
                    likeBusy={Boolean(likeBusyMap[item.id])}
                    onLike={handleLike}
                    onOpenDetails={handleOpenDetails}
                    onShare={onShare}
                  />
                ))}
              </div>

              {filteredItems.length > visibleCount && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[48px] px-7 py-3 rounded-2xl bg-surface text-steel-ink text-sm font-semibold shadow-(--shadow-card) hover:bg-steel hover:text-white transition-colors cursor-pointer tabular-nums"
                  >
                    Show more ({filteredItems.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation Bar (Home, +, Returned) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 glass-bar border-t border-slate-200/80 pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-3 items-center h-16 max-w-md mx-auto px-2">
          <button
            type="button"
            onClick={() => {
              setTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'home' ? 'text-steel font-semibold' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Home className="h-[22px] w-[22px]" aria-hidden="true" />
            <span className="text-[11px] leading-none">Home</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setReportModalType('lost')}
              aria-label="File a new report"
              className="h-12 w-12 rounded-2xl bg-coral text-white shadow-md hover:bg-coral-dark active:scale-95 transition-all flex items-center justify-center cursor-pointer"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setTab('returned');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
              tab === 'returned' ? 'text-success font-semibold' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <CheckCircle2 className="h-[22px] w-[22px]" aria-hidden="true" />
            <span className="text-[11px] leading-none">Returned</span>
          </button>
        </div>
      </nav>

      {/* Item Detail Modal */}
      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          allItems={items}
          studentId={studentId}
          focusCommentsInitially={focusComments}
          likeBusy={Boolean(likeBusyMap[selectedItem.id])}
          onClose={() => {
            setSelectedItemId(null);
            setFocusComments(false);
          }}
          onLike={handleLike}
          onShare={onShare}
          onSelectItem={(next) => {
            setSelectedItemId(next.id);
            setFocusComments(false);
          }}
          onRefresh={async () => {
            await loadItems({ silent: true });
          }}
          onToast={onToast}
        />
      )}

      {/* Report Form Modal */}
      {reportModalType && (
        <ReportFormModal
          initialType={reportModalType}
          allItems={items}
          studentId={studentId}
          onClose={() => setReportModalType(null)}
          onSuccess={async () => {
            setReportModalType(null);
            setTab('home');
            await loadItems({ silent: true });
          }}
          onSelectMatch={(matchItem) => {
            setReportModalType(null);
            setSelectedItemId(matchItem.id);
            setFocusComments(false);
          }}
          onToast={onToast}
        />
      )}
    </div>
  );
}
