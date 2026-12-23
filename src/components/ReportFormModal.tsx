import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, ImagePlus, Trash2, X } from 'lucide-react';
import { createItem } from '../lib/api';
import { CATEGORIES, LOCATIONS, POSTER_NAME_KEY } from '../lib/constants';
import {
  compressImageToJpegBase64,
  findPossibleMatches,
  isValidEmail,
  isValidPhone,
  isValidPin,
  todayDateValue,
} from '../lib/utils';
import type {
  CampusLocation,
  Category,
  Item,
  ItemType,
  ReportDraft,
  ToastKind,
} from '../types';
import { ItemImage } from './ItemImage';

interface ReportFormModalProps {
  initialType: ItemType;
  allItems: Item[];
  studentId: string;
  onClose: () => void;
  onSuccess: () => Promise<void>;
  onSelectMatch: (item: Item) => void;
  onToast: (kind: ToastKind, text: string) => void;
}

function makeInitialDraft(type: ItemType): ReportDraft {
  let savedName = '';
  try {
    savedName = sessionStorage.getItem(POSTER_NAME_KEY) || '';
  } catch {
    savedName = '';
  }
  return {
    type,
    title: '',
    category: 'Electronics',
    location: 'Main Library',
    date: todayDateValue(),
    description: '',
    holding: 'with_me',
    place: '',
    department: '',
    name: savedName,
    email: '',
    phone: '',
    pin: '',
    code: '',
    imageBase64: '',
    imagePreview: '',
    imageName: '',
  };
}

export function ReportFormModal({
  initialType,
  allItems,
  studentId,
  onClose,
  onSuccess,
  onSelectMatch,
  onToast,
}: ReportFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState<ReportDraft>(() => makeInitialDraft(initialType));
  const [imageBusy, setImageBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, submitting]);

  const possibleMatches = useMemo(() => {
    if (!draft.title.trim() && !draft.location) return [];
    return findPossibleMatches(allItems, {
      type: draft.type,
      category: draft.category,
      location: draft.location,
      title: draft.title,
    });
  }, [allItems, draft.type, draft.category, draft.location, draft.title]);

  const update = <K extends keyof ReportDraft>(key: K, value: ReportDraft[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (error) setError(null);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageBusy(true);
    setError(null);
    try {
      const { base64, dataUrl } = await compressImageToJpegBase64(file);
      setDraft((prev) => ({
        ...prev,
        imageBase64: base64,
        imagePreview: dataUrl,
        imageName: file.name,
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process photo.';
      setError(msg);
      onToast('error', msg);
    } finally {
      setImageBusy(false);
    }
  };

  const handleRemoveImage = () => {
    setDraft((prev) => ({
      ...prev,
      imageBase64: '',
      imagePreview: '',
      imageName: '',
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!draft.title.trim()) {
      setError('Enter a short title for the item.');
      return;
    }
    if (!draft.description.trim()) {
      setError('Add a helpful description so others can recognize it.');
      return;
    }
    if (!draft.date) {
      setError('Choose the date.');
      return;
    }
    if (draft.type === 'found') {
      if (!draft.imageBase64) {
        setError('A photo is required for found items.');
        return;
      }
      if (draft.holding === 'submitted' && (!draft.place.trim() || !draft.department.trim())) {
        setError('Enter both the place and department where the item was submitted.');
        return;
      }
    }
    if (!draft.name.trim()) {
      setError('Enter your name.');
      return;
    }
    if (!isValidEmail(draft.email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (!isValidPhone(draft.phone)) {
      setError('Phone must be 10 digits or left blank.');
      return;
    }
    if (!isValidPin(draft.pin)) {
      setError('Choose a 4-digit PIN to mark this item as returned later.');
      return;
    }
    if (!draft.code.trim()) {
      setError('Enter the campus code to submit your report.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createItem(studentId, {
        code: draft.code.trim(),
        type: draft.type,
        title: draft.title.trim(),
        category: draft.category,
        description: draft.description.trim(),
        location: draft.location,
        date: draft.date,
        name: draft.name.trim(),
        email: draft.email.trim(),
        phone: draft.phone.trim(),
        pin: draft.pin.trim(),
        image: draft.imageBase64,
        holding: draft.type === 'found' ? draft.holding : undefined,
        place: draft.type === 'found' && draft.holding === 'submitted' ? draft.place.trim() : '',
        department:
          draft.type === 'found' && draft.holding === 'submitted' ? draft.department.trim() : '',
      });

      if (!res.ok) {
        // Keep all form data intact on failure
        setError(res.error || 'Could not submit report. Please try again.');
        onToast('error', res.error || 'Could not submit report.');
        return;
      }

      try {
        sessionStorage.setItem(POSTER_NAME_KEY, draft.name.trim());
      } catch {
        // Ignore storage errors
      }
      onToast('success', `${draft.type === 'found' ? 'Found' : 'Lost'} report posted.`);
      await onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  const isFound = draft.type === 'found';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-form-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[93vh] sm:max-h-[90vh] glass-modal rounded-t-[28px] sm:rounded-[24px] shadow-(--shadow-sheet) flex flex-col overflow-hidden animate-slide-up">
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-b border-slate-200/70 flex items-center justify-between gap-3 shrink-0">
          <h2 id="report-form-title" className="text-lg sm:text-xl font-bold text-ink">
            Report an item
          </h2>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close report form"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 sm:p-6 space-y-5" noValidate>
          {/* Lost / Found Toggle */}
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-slate-100" role="group" aria-label="Report type">
            <button
              type="button"
              disabled={submitting}
              onClick={() => update('type', 'lost')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                !isFound
                  ? 'bg-steel text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              I Lost Something
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => update('type', 'found')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                isFound
                  ? 'bg-coral text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              I Found Something
            </button>
          </div>

          {/* Photo upload */}
          <div>
            <label className="block text-sm font-medium text-ink mb-2">
              Photo {isFound ? <span className="text-coral-ink">(required)</span> : <span className="text-ink-muted">(optional)</span>}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={submitting || imageBusy}
              className="sr-only"
              aria-label="Upload item photo"
            />
            {draft.imagePreview ? (
              <div className="relative rounded-2xl overflow-hidden bg-slate-100 aspect-[16/9]">
                <img
                  src={draft.imagePreview}
                  alt="Selected item preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 right-3 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting || imageBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-900/75 text-white text-xs font-semibold hover:bg-slate-900 transition-colors inline-flex items-center gap-1.5 backdrop-blur-sm cursor-pointer"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    Replace
                  </button>
                  <button
                    type="button"
                    disabled={submitting || imageBusy}
                    onClick={handleRemoveImage}
                    aria-label="Remove photo"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-danger text-white hover:bg-[#9E2E2E] transition-colors flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting || imageBusy}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[120px] rounded-2xl border-2 border-dashed border-slate-300 hover:border-steel bg-canvas hover:bg-steel-soft/40 transition-colors flex flex-col items-center justify-center gap-2 px-4 py-6 text-center cursor-pointer disabled:opacity-60"
              >
                <div className="h-11 w-11 rounded-2xl bg-white shadow-sm flex items-center justify-center text-steel">
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-semibold text-ink">
                  {imageBusy ? 'Resizing photo...' : 'Tap to upload or take a photo'}
                </span>
                <span className="text-xs text-ink-muted">
                  Automatically resized to max 800px JPEG
                </span>
              </button>
            )}
          </div>

          {/* Item details */}
          <div>
            <label htmlFor="report-title" className="block text-sm font-medium text-ink mb-1.5">
              Item title *
            </label>
            <input
              id="report-title"
              type="text"
              required
              maxLength={120}
              value={draft.title}
              onChange={(e) => update('title', e.target.value)}
              placeholder={isFound ? 'e.g. Black Sony wireless earbuds' : 'e.g. Blue Casio calculator'}
              disabled={submitting}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink placeholder:text-ink-muted focus:border-steel"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="report-category" className="block text-sm font-medium text-ink mb-1.5">
                Category *
              </label>
              <select
                id="report-category"
                value={draft.category}
                onChange={(e) => update('category', e.target.value as Category)}
                disabled={submitting}
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-sm text-ink focus:border-steel"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-location" className="block text-sm font-medium text-ink mb-1.5">
                Location *
              </label>
              <select
                id="report-location"
                value={draft.location}
                onChange={(e) => update('location', e.target.value as CampusLocation)}
                disabled={submitting}
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-sm text-ink focus:border-steel"
              >
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-date" className="block text-sm font-medium text-ink mb-1.5">
                Date *
              </label>
              <input
                id="report-date"
                type="date"
                required
                max={todayDateValue()}
                value={draft.date}
                onChange={(e) => update('date', e.target.value)}
                disabled={submitting}
                className="w-full min-h-[46px] px-3 rounded-xl bg-white border border-slate-200 text-sm text-ink tabular-nums focus:border-steel"
              />
            </div>
          </div>

          {/* Live Possible Matches preview */}
          {possibleMatches.length > 0 && (
            <div className="rounded-2xl bg-steel-soft p-4">
              <p className="text-sm font-semibold text-steel-ink">
                Possible matches already posted
              </p>
              <p className="text-xs text-ink-secondary mt-0.5 mb-3">
                Before posting, check if one of these open reports is your item.
              </p>
              <div className="space-y-2">
                {possibleMatches.map((m) => (
                  <button
                    key={m.item.id}
                    type="button"
                    onClick={() => onSelectMatch(m.item)}
                    className="w-full flex items-center gap-3 p-2 rounded-xl bg-white hover:bg-slate-50 transition-colors text-left cursor-pointer"
                  >
                    <ItemImage
                      src={m.item.photo}
                      alt={m.item.title}
                      category={m.item.category}
                      type={m.item.type}
                      compact
                      className="w-12 h-12 rounded-lg shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink truncate">{m.item.title}</p>
                      <p className="text-xs text-ink-muted truncate">
                        {m.item.type === 'found' ? 'Found' : 'Lost'} · {m.item.location}
                        {m.sameLocation ? ' · Same spot' : ''}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-steel tabular-nums shrink-0 pr-1">
                      Score {m.score}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label htmlFor="report-desc" className="block text-sm font-medium text-ink mb-1.5">
              Description *
            </label>
            <textarea
              id="report-desc"
              rows={3}
              required
              maxLength={500}
              value={draft.description}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Describe color, brand, stickers, or any identifying marks."
              disabled={submitting}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-sm text-ink placeholder:text-ink-muted resize-none focus:border-steel"
            />
          </div>

          {/* Found item holding choice */}
          {isFound && (
            <div className="rounded-2xl bg-coral-soft p-4 space-y-3">
              <p className="text-sm font-semibold text-coral-ink">
                Is it with you or submitted somewhere?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => update('holding', 'with_me')}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    draft.holding === 'with_me'
                      ? 'bg-coral text-white shadow-sm'
                      : 'bg-white text-ink hover:bg-slate-50'
                  }`}
                >
                  It is with me
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => update('holding', 'submitted')}
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    draft.holding === 'submitted'
                      ? 'bg-coral text-white shadow-sm'
                      : 'bg-white text-ink hover:bg-slate-50'
                  }`}
                >
                  Submitted somewhere
                </button>
              </div>

              {draft.holding === 'submitted' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label htmlFor="report-place" className="block text-xs font-medium text-ink mb-1">
                      Place *
                    </label>
                    <input
                      id="report-place"
                      type="text"
                      required
                      value={draft.place}
                      onChange={(e) => update('place', e.target.value)}
                      placeholder="e.g. Security desk, Room 104"
                      disabled={submitting}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-dept" className="block text-xs font-medium text-ink mb-1">
                      Department *
                    </label>
                    <input
                      id="report-dept"
                      type="text"
                      required
                      value={draft.department}
                      onChange={(e) => update('department', e.target.value)}
                      placeholder="e.g. Administration, Library"
                      disabled={submitting}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Poster contact details */}
          <div className="pt-4 border-t border-slate-200/70 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-ink">Your contact details</h3>
              <p className="mt-1 text-xs text-ink-secondary">
                Your name, email and phone are visible to logged-in students so they can reach you.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="report-name" className="block text-sm font-medium text-ink mb-1.5">
                  Name *
                </label>
                <input
                  id="report-name"
                  type="text"
                  required
                  value={draft.name}
                  onChange={(e) => update('name', e.target.value)}
                  placeholder="Full name"
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink focus:border-steel"
                />
              </div>

              <div>
                <label htmlFor="report-phone" className="block text-sm font-medium text-ink mb-1.5">
                  Phone <span className="text-ink-muted font-normal">(optional)</span>
                </label>
                <input
                  id="report-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={draft.phone}
                  onChange={(e) => update('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit number"
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink tabular-nums focus:border-steel"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="report-email" className="block text-sm font-medium text-ink mb-1.5">
                  Email *
                </label>
                <input
                  id="report-email"
                  type="email"
                  required
                  value={draft.email}
                  onChange={(e) => update('email', e.target.value)}
                  placeholder="you@campus.edu"
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink focus:border-steel"
                />
              </div>

              <div>
                <label htmlFor="report-pin" className="block text-sm font-medium text-ink mb-1.5">
                  4-digit PIN *
                </label>
                <input
                  id="report-pin"
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={4}
                  value={draft.pin}
                  onChange={(e) => update('pin', e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Used to mark returned"
                  disabled={submitting}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink tabular-nums focus:border-steel"
                />
              </div>
            </div>
          </div>

          {/* Campus code at the end */}
          <div className="pt-4 border-t border-slate-200/70">
            <label htmlFor="report-campus-code" className="block text-sm font-medium text-ink mb-1.5">
              Campus code *
            </label>
            <input
              id="report-campus-code"
              type="text"
              required
              autoComplete="off"
              value={draft.code}
              onChange={(e) => update('code', e.target.value)}
              placeholder="Enter your department campus code"
              disabled={submitting}
              className="w-full min-h-[46px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-ink focus:border-steel"
            />
            <p className="mt-1 text-xs text-ink-muted">
              Verified only when submitting a report.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-danger-soft text-danger px-4 py-3 text-sm font-medium"
            >
              {error}
            </p>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pb-safe">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-slate-100 text-ink text-sm font-medium hover:bg-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || imageBusy}
              className={`min-h-[48px] px-6 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                isFound ? 'bg-coral hover:bg-coral-dark' : 'bg-steel hover:bg-steel-dark'
              }`}
            >
              {submitting
                ? 'Submitting...'
                : isFound
                  ? 'Post found item'
                  : 'Post lost item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
