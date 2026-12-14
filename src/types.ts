export const COLLEGE_ROLL_NUMBER = '2601040076';

export type PageView =
  | 'home'
  | 'dashboard'
  | 'marketplace'
  | 'offer-details'
  | 'mentor-profile'
  | 'booking-confirmation'
  | 'wallet'
  | 'sessions'
  | 'mentor-desk'
  | 'calendar'
  | 'leaderboard'
  | 'profile'
  | 'about';

export interface CategoryInfo {
  slug: string;
  name: string;
  description: string;
  icon: string;
  image_url: string;
  offer_count: number;
}

export interface Member {
  id: string;
  name: string;
  department: string;
  year_of_study: string;
  bio: string;
  avatar_url: string;
  teaching_experience: string;
  wallet_balance: number;
  starting_credits: number;
  offers_count: number;
  active_bookings_count: number;
  completed_sessions_count: number;
}

export interface AuthMember extends Member {
  email: string;
  role: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  member: AuthMember;
}

export interface TimeSlot {
  id: string;
  offer_id: string;
  start_time: string;
  end_time: string;
  is_booked: boolean;
  is_past: boolean;
  is_available: boolean;
}

export interface Offer {
  id: string;
  mentor_id: string;
  mentor_name: string;
  mentor_department: string;
  mentor_avatar_url: string;
  mentor_experience_level: string;
  title: string;
  category: string;
  description: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration_minutes: 30 | 60;
  credit_cost: number;
  average_rating: number;
  rating_count: number;
  open_slots_count: number;
  is_fully_booked: boolean;
  image_url: string;
  learning_outcomes: string[];
  next_available_slot: string | null;
  available_slots: TimeSlot[];
  created_at: string;
}

export interface Rating {
  id: string;
  booking_id: string;
  offer_id: string;
  mentor_id: string;
  learner_id: string;
  learner_name: string;
  stars: number;
  comment: string;
  created_at: string;
}

export interface RatingDistributionBucket {
  stars: number;
  count: number;
}

export interface OfferReviewsSummary {
  offer_id: string;
  average_rating: number;
  total_reviews: number;
  distribution: RatingDistributionBucket[];
  reviews: Rating[];
}

export interface Booking {
  id: string;
  offer_id: string;
  slot_id: string;
  skill_title: string;
  category: string;
  level: string;
  mentor_id: string;
  mentor_name: string;
  mentor_avatar_url: string;
  learner_id: string;
  learner_name: string;
  learner_avatar_url: string;
  learner_department: string;
  learner_year: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  credits_cost: number;
  status: 'BOOKED' | 'COMPLETED' | 'CANCELLED';
  refund_amount: number;
  cancelled_at: string | null;
  completed_at: string | null;
  created_at: string;
  can_cancel: boolean;
  estimated_refund: number;
  can_complete: boolean;
  can_rate: boolean;
  rating: Rating | null;
}

export interface Transaction {
  id: string;
  member_id: string;
  booking_id: string;
  transaction_type: 'BOOKING' | 'REFUND' | 'EARNING';
  amount: number;
  description: string;
  created_at: string;
}

export interface WalletSummary {
  member_id: string;
  member_name: string;
  starting_credits: number;
  current_balance: number;
  total_earned: number;
  total_spent: number;
  total_refunds: number;
  ledger_sum: number;
  is_ledger_consistent: boolean;
  transactions: Transaction[];
}

export interface OfferFilters {
  search?: string;
  category?: string;
  level?: string;
  mentor_id?: string;
  min_credits?: number;
  max_credits?: number;
  min_rating?: number;
  available_only?: boolean;
  sort_by?:
    | 'credit_cost'
    | 'average_rating'
    | 'open_slots'
    | 'experience'
    | 'title'
    | 'mentor_name'
    | '';
  sort_order?: 'asc' | 'desc';
}

export interface CommunityStats {
  total_offers: number;
  active_members: number;
  completed_sessions: number;
  total_bookings: number;
  total_open_slots: number;
}

export interface LeaderboardEntry {
  rank: number;
  member_id: string;
  member_name: string;
  department: string;
  year_of_study: string;
  avatar_url: string;
  completed_sessions_taught: number;
  credits_earned: number;
  offers_count: number;
  average_rating: number;
  total_ratings: number;
}

export interface LearnerLeaderboardEntry {
  rank: number;
  member_id: string;
  member_name: string;
  department: string;
  year_of_study: string;
  avatar_url: string;
  completed_sessions_learned: number;
  unique_skills_learned: number;
  credits_spent: number;
}

export interface RecommendationItem {
  offer: Offer;
  reason: string;
}

export interface CategoryMetric {
  category: string;
  sessions: number;
  credits: number;
}

export interface MemberAnalytics {
  member_id: string;
  member_name: string;
  sessions_attended: number;
  sessions_completed: number;
  skills_taught: number;
  skills_learned_count: number;
  sessions_booked_active: number;
  credits_earned: number;
  credits_spent: number;
  credits_refunded: number;
  current_balance: number;
  category_activity: CategoryMetric[];
}

export interface AchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  target_value: number;
  progress_current: number;
  progress_percent: number;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface MentorProfileData {
  member: Member;
  total_completed_sessions: number;
  average_rating: number;
  total_reviews: number;
  offers: Offer[];
  achievements: AchievementItem[];
  recent_reviews: Rating[];
}

export interface AppNotification {
  id: string;
  member_id: string;
  event_type: string;
  title: string;
  message: string;
  related_id: string;
  is_read: boolean;
  created_at: string;
}

export interface BookingMessage {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_name: string;
  sender_avatar_url: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface UnreadMessagesSummary {
  member_id: string;
  total_unread: number;
  unread_by_booking: Record<string, number>;
}
