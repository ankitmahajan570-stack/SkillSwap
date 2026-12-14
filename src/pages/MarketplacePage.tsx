import { ArrowUpDown, Clock, Coins, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ImageWithFallback } from '../components/ImageWithFallback';
import type { CategoryInfo, Member, Offer, OfferFilters } from '../types';
import { formatISTDate, formatISTTime } from '../utils/formatters';

interface MarketplacePageProps {
  offers: Offer[];
  categories: CategoryInfo[];
  currentMember: Member | null;
  filters: OfferFilters;
  loading: boolean;
  onFiltersChange: (next: OfferFilters) => void;
  onSelectOffer: (offerId: string) => void;
  onSelectMentor: (mentorId: string) => void;
}

const LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced'];
const PAGE_SIZE = 12;

export function MarketplacePage({
  offers,
  categories,
  currentMember,
  filters,
  loading,
  onFiltersChange,
  onSelectOffer,
  onSelectMentor,
}: MarketplacePageProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filters]);

  const sortValue = filters.sort_by
    ? `${filters.sort_by}:${filters.sort_order || 'asc'}`
    : '';

  const handleSortChange = (val: string) => {
    if (!val) {
      onFiltersChange({ ...filters, sort_by: '', sort_order: 'asc' });
      return;
    }
    const [sort_by, sort_order] = val.split(':') as [
      'credit_cost' | 'average_rating' | 'open_slots' | 'experience' | 'title' | 'mentor_name',
      'asc' | 'desc',
    ];
    onFiltersChange({ ...filters, sort_by, sort_order });
  };

  const resetAllFilters = () => {
    onFiltersChange({
      search: '',
      category: 'All',
      level: 'All',
      min_credits: 1,
      max_credits: 5,
      min_rating: 0,
      available_only: false,
      sort_by: '',
      sort_order: 'asc',
    });
  };

  const hasActiveFilters = Boolean(
    filters.search?.trim() ||
      (filters.category && filters.category !== 'All') ||
      (filters.level && filters.level !== 'All') ||
      (filters.min_credits && filters.min_credits > 1) ||
      (filters.max_credits && filters.max_credits < 5) ||
      (filters.min_rating && filters.min_rating > 0) ||
      filters.available_only ||
      filters.sort_by
  );

  const visibleOffers = offers.slice(0, visibleCount);
  const canLoadMore = visibleCount < offers.length;

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Peer Skill Marketplace
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Browse verified student-led sessions across 20 categories, filter by credit range and availability, and book an IST slot.
          </p>
        </div>
        <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
          Showing {visibleOffers.length} of {offers.length} skill {offers.length === 1 ? 'offer' : 'offers'}
        </p>
      </div>

      {/* Category Quick Scroll Bar */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onFiltersChange({ ...filters, category: 'All' })}
            className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              !filters.category || filters.category === 'All'
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => {
            const active = filters.category === cat.name;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() =>
                  onFiltersChange({
                    ...filters,
                    category: active ? 'All' : cat.name,
                  })
                }
                className={`shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat.name}{' '}
                <span className="ml-1 font-mono opacity-75">({cat.offer_count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative lg:col-span-4">
            <label htmlFor="marketplace-search" className="sr-only">
              Search by skill, category, or mentor name
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="marketplace-search"
              type="text"
              value={filters.search || ''}
              onChange={(e) => onFiltersChange({ ...filters, search: e.target.value })}
              placeholder="Search skills, topics, or mentors..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-500 dark:focus:bg-slate-900"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={filters.category || 'All'}
              onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="All">All 20 Categories</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.name}>
                  {c.name} ({c.offer_count})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="level-filter" className="sr-only">
              Filter by difficulty
            </label>
            <select
              id="level-filter"
              value={filters.level || 'All'}
              onChange={(e) => onFiltersChange({ ...filters, level: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl === 'All' ? 'All Levels' : lvl}
                </option>
              ))}
            </select>
          </div>

          <div className="relative lg:col-span-3">
            <label htmlFor="sort-select" className="sr-only">
              Sort skill offers
            </label>
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <select
              id="sort-select"
              value={sortValue}
              onChange={(e) => handleSortChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-8 pr-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">Sort: Default (Newest)</option>
              <option value="credit_cost:asc">Credits: Low to High</option>
              <option value="credit_cost:desc">Credits: High to Low</option>
              <option value="average_rating:desc">Rating: High to Low</option>
              <option value="average_rating:asc">Rating: Low to High</option>
              <option value="experience:desc">Most Experienced Mentors</option>
              <option value="title:asc">Skill Name: A–Z</option>
              <option value="title:desc">Skill Name: Z–A</option>
              <option value="mentor_name:asc">Mentor Name: A–Z</option>
              <option value="mentor_name:desc">Mentor Name: Z–A</option>
              <option value="open_slots:desc">Availability: Most Open Slots</option>
            </select>
          </div>
        </div>

        {/* Secondary Filter Strip: Credit Range, Min Rating, Availability */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters:</span>
            </span>

            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span>Min Credits:</span>
              <select
                aria-label="Minimum credit cost"
                value={filters.min_credits ?? 1}
                onChange={(e) => {
                  const nextMin = Number(e.target.value);
                  const currMax = filters.max_credits ?? 5;
                  onFiltersChange({
                    ...filters,
                    min_credits: nextMin,
                    max_credits: Math.max(nextMin, currMax),
                  });
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                {[1, 2, 3, 4, 5].map((c) => (
                  <option key={c} value={c}>
                    From {c} cr
                  </option>
                ))}
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span>Max Credits:</span>
              <select
                aria-label="Maximum credit cost"
                value={filters.max_credits ?? 5}
                onChange={(e) => {
                  const nextMax = Number(e.target.value);
                  const currMin = filters.min_credits ?? 1;
                  onFiltersChange({
                    ...filters,
                    min_credits: Math.min(currMin, nextMax),
                    max_credits: nextMax,
                  });
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={5}>Up to 5 cr</option>
                <option value={4}>Up to 4 cr</option>
                <option value={3}>Up to 3 cr</option>
                <option value={2}>Up to 2 cr</option>
                <option value={1}>1 cr only</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span>Min Rating:</span>
              <select
                aria-label="Minimum rating"
                value={filters.min_rating ?? 0}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    min_rating: Number(e.target.value),
                  })
                }
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
              >
                <option value={0}>Any rating</option>
                <option value={3.5}>3.5+ stars</option>
                <option value={4}>4.0+ stars</option>
                <option value={4.5}>4.5+ stars</option>
              </select>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(filters.available_only)}
                onChange={(e) =>
                  onFiltersChange({
                    ...filters,
                    available_only: e.target.checked,
                  })
                }
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Open slots only</span>
            </label>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
            No matching skill offers found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing your search query or adjusting the category, credit range, and difficulty filters.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleOffers.map((offer) => {
              const isOwnOffer = currentMember?.id === offer.mentor_id;
              const isFullyBooked = offer.is_fully_booked;

              return (
                <motion.article
                  key={offer.id}
                  whileHover={{ y: -2 }}
                  transition={{ duration: 0.15 }}
                  className="group flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div>
                    {/* Cover Image */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
                      <ImageWithFallback
                        src={offer.image_url}
                        alt={`${offer.title} — ${offer.category}`}
                        fallbackLabel={offer.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 p-3.5 text-xs text-slate-200">
                        <span className="truncate font-medium">
                          {offer.category} · {offer.level}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono font-semibold tabular-nums text-amber-300">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {offer.rating_count > 0
                            ? `${offer.average_rating.toFixed(1)} (${offer.rating_count})`
                            : 'New'}
                        </span>
                      </div>
                    </div>

                    <div className="p-5">
                      <h3 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                        {offer.title}
                      </h3>

                      <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {offer.description}
                      </p>

                      {/* Clickable Mentor Row */}
                      <button
                        type="button"
                        onClick={() => onSelectMentor(offer.mentor_id)}
                        className="mt-4 flex items-center gap-2.5 text-left transition-colors hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        <img
                          src={offer.mentor_avatar_url}
                          alt={offer.mentor_name}
                          referrerPolicy="no-referrer"
                          className="h-7 w-7 rounded-full border border-slate-200 object-cover object-top dark:border-slate-700"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                            {offer.mentor_name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {offer.mentor_experience_level}
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Footer Strip */}
                  <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {offer.duration_minutes}m
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          <Coins className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                          {offer.credit_cost} cr
                        </span>
                      </div>

                      <span
                        className={`font-medium tabular-nums ${
                          isFullyBooked
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isFullyBooked
                          ? 'Fully Booked'
                          : `${offer.open_slots_count} open ${
                              offer.open_slots_count === 1 ? 'slot' : 'slots'
                            }`}
                      </span>
                    </div>

                    {offer.next_available_slot && !isFullyBooked && (
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Next: {formatISTDate(offer.next_available_slot)} ·{' '}
                        <span className="font-mono tabular-nums">
                          {formatISTTime(offer.next_available_slot)} IST
                        </span>
                      </p>
                    )}

                    <div className="mt-3.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectOffer(offer.id)}
                        className="flex-1 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectOffer(offer.id)}
                        disabled={isFullyBooked && !isOwnOffer}
                        className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                          isOwnOffer
                            ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                            : isFullyBooked
                              ? 'cursor-not-allowed bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
                              : 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500'
                        }`}
                      >
                        {isOwnOffer
                          ? 'Your Offer'
                          : isFullyBooked
                            ? 'Fully Booked'
                            : 'Book Session'}
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {canLoadMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Load More Skills ({offers.length - visibleOffers.length} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
