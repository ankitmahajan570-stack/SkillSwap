import type {
  AchievementItem,
  AppNotification,
  AuthMember,
  AuthResponse,
  Booking,
  BookingMessage,
  CategoryInfo,
  CommunityStats,
  LeaderboardEntry,
  LearnerLeaderboardEntry,
  Member,
  MemberAnalytics,
  MentorProfileData,
  Offer,
  OfferFilters,
  OfferReviewsSummary,
  Rating,
  RecommendationItem,
  TimeSlot,
  UnreadMessagesSummary,
  WalletSummary,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

// Session Bearer token held strictly in JS memory (never localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (authToken && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const detail =
      (data && typeof data.detail === 'string' && data.detail) ||
      `Request failed (${res.status})`;
    const code = data && typeof data.code === 'string' ? data.code : undefined;
    throw new ApiError(detail, res.status, code);
  }

  return data as T;
}

export const api = {
  getHealth: () =>
    request<{ status: string; timezone: string; server_time_ist: string; demo_mode: boolean }>(
      '/api/health'
    ),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    department: string;
    year_of_study: string;
    bio?: string;
    teaching_experience?: string;
  }) =>
    request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  startDemoSession: (memberId: string) =>
    request<AuthResponse>('/api/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId }),
    }),

  getMe: () => request<AuthMember>('/api/auth/me'),

  updateMe: (payload: {
    name?: string;
    department?: string;
    year_of_study?: string;
    bio?: string;
    teaching_experience?: string;
  }) =>
    request<AuthMember>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCategories: () => request<CategoryInfo[]>('/api/categories'),

  getMembers: () => request<Member[]>('/api/members'),

  getMember: (memberId: string) => request<Member>(`/api/members/${memberId}`),

  getMentorProfile: (mentorId: string) =>
    request<MentorProfileData>(`/api/mentors/${mentorId}`),

  getWallet: (memberId: string) =>
    request<WalletSummary>(`/api/members/${memberId}/wallet`),

  getOffers: (filters: OfferFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.search?.trim()) params.set('search', filters.search.trim());
    if (filters.category && filters.category !== 'All') {
      params.set('category', filters.category);
    }
    if (filters.level && filters.level !== 'All') {
      params.set('level', filters.level);
    }
    if (filters.mentor_id) params.set('mentor_id', filters.mentor_id);
    if (filters.min_credits && filters.min_credits > 1) {
      params.set('min_credits', String(filters.min_credits));
    }
    if (filters.max_credits && filters.max_credits < 5) {
      params.set('max_credits', String(filters.max_credits));
    }
    if (filters.min_rating && filters.min_rating > 0) {
      params.set('min_rating', String(filters.min_rating));
    }
    if (filters.available_only) {
      params.set('available_only', 'true');
    }
    if (filters.sort_by) params.set('sort_by', filters.sort_by);
    if (filters.sort_order) params.set('sort_order', filters.sort_order);
    const qs = params.toString();
    return request<Offer[]>(`/api/offers${qs ? `?${qs}` : ''}`);
  },

  getOffer: (offerId: string) => request<Offer>(`/api/offers/${offerId}`),

  getSimilarOffers: (offerId: string) =>
    request<Offer[]>(`/api/offers/${offerId}/similar`),

  getOfferSlots: (offerId: string) =>
    request<TimeSlot[]>(`/api/offers/${offerId}/slots`),

  getOfferRatings: (offerId: string) =>
    request<Rating[]>(`/api/offers/${offerId}/ratings`),

  getOfferReviewsSummary: (offerId: string) =>
    request<OfferReviewsSummary>(`/api/offers/${offerId}/reviews`),

  createOffer: (payload: {
    mentor_id: string;
    title: string;
    category: string;
    description: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    duration_minutes: 30 | 60;
    credit_cost: number;
    slot_start_times: string[];
    learning_outcomes?: string[];
  }) =>
    request<Offer>('/api/offers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateOffer: (
    offerId: string,
    payload: {
      mentor_id: string;
      title?: string;
      category?: string;
      description?: string;
      level?: 'Beginner' | 'Intermediate' | 'Advanced';
      credit_cost?: number;
      learning_outcomes?: string[];
    }
  ) =>
    request<Offer>(`/api/offers/${offerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteOffer: (offerId: string, mentorId: string) =>
    request<{ deleted: boolean; offer_id: string }>(
      `/api/offers/${offerId}?mentor_id=${encodeURIComponent(mentorId)}`,
      { method: 'DELETE' }
    ),

  addOfferSlots: (
    offerId: string,
    payload: { mentor_id: string; slot_start_times: string[] }
  ) =>
    request<Offer>(`/api/offers/${offerId}/slots`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteOfferSlot: (offerId: string, slotId: string, mentorId: string) =>
    request<Offer>(
      `/api/offers/${offerId}/slots/${slotId}?mentor_id=${encodeURIComponent(mentorId)}`,
      { method: 'DELETE' }
    ),

  createBooking: (payload: {
    learner_id: string;
    offer_id: string;
    slot_id: string;
  }) =>
    request<Booking>('/api/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBooking: (bookingId: string) =>
    request<Booking>(`/api/bookings/${bookingId}`),

  getMemberBookings: (
    memberId: string,
    role: 'all' | 'learner' | 'mentor' = 'all'
  ) => request<Booking[]>(`/api/members/${memberId}/bookings?role=${role}`),

  cancelBooking: (bookingId: string, memberId: string) =>
    request<Booking>(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ member_id: memberId }),
    }),

  completeBooking: (bookingId: string, mentorId: string) =>
    request<Booking>(`/api/bookings/${bookingId}/complete`, {
      method: 'POST',
      body: JSON.stringify({ mentor_id: mentorId }),
    }),

  rateBooking: (
    bookingId: string,
    payload: { learner_id: string; stars: number; comment: string }
  ) =>
    request<Rating>(`/api/bookings/${bookingId}/rating`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getStats: () => request<CommunityStats>('/api/stats'),

  getLeaderboard: () => request<LeaderboardEntry[]>('/api/leaderboard'),

  getLearnerLeaderboard: () =>
    request<LearnerLeaderboardEntry[]>('/api/leaderboard/learners'),

  getRecommendations: (memberId: string) =>
    request<RecommendationItem[]>(`/api/recommendations/${memberId}`),

  getAnalytics: (memberId: string) =>
    request<MemberAnalytics>(`/api/analytics/${memberId}`),

  getMemberInterests: (memberId: string) =>
    request<string[]>(`/api/interests/${memberId}`),

  updateMemberInterests: (memberId: string, categories: string[]) =>
    request<string[]>(`/api/interests/${memberId}`, {
      method: 'PUT',
      body: JSON.stringify({ categories }),
    }),

  getAchievements: (memberId: string) =>
    request<AchievementItem[]>(`/api/achievements/${memberId}`),

  getNotifications: (memberId: string) =>
    request<AppNotification[]>(`/api/notifications/${memberId}`),

  markNotificationRead: (notificationId: string, memberId: string) =>
    request<AppNotification>(
      `/api/notifications/${notificationId}/read?member_id=${encodeURIComponent(memberId)}`,
      { method: 'POST' }
    ),

  markAllNotificationsRead: (memberId: string) =>
    request<{ member_id: string; marked_read: number }>(
      `/api/notifications/${memberId}/read-all`,
      { method: 'POST' }
    ),

  getBookingMessages: (bookingId: string, viewerId: string) =>
    request<BookingMessage[]>(
      `/api/bookings/${bookingId}/messages?viewer_id=${encodeURIComponent(viewerId)}`
    ),

  sendBookingMessage: (bookingId: string, senderId: string, content: string) =>
    request<BookingMessage>(`/api/bookings/${bookingId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ sender_id: senderId, content }),
    }),

  getUnreadMessages: (memberId: string) =>
    request<UnreadMessagesSummary>(`/api/members/${memberId}/unread-messages`),

  resetDemoData: () =>
    request<{ status: string; seeded: boolean }>('/api/demo/reset', {
      method: 'POST',
    }),
};
