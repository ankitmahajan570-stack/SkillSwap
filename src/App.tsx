import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { BookingChatModal } from './components/BookingChatModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Layout } from './components/Layout';
import { ToastBanner, type ToastMessage } from './components/ToastBanner';
import { AboutPage } from './pages/AboutPage';
import { BookingConfirmationPage } from './pages/BookingConfirmationPage';
import { CalendarPage } from './pages/CalendarPage';
import { DashboardPage } from './pages/DashboardPage';
import { LandingPage } from './pages/LandingPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { MentorDeskPage } from './pages/MentorDeskPage';
import { MentorProfilePage } from './pages/MentorProfilePage';
import { OfferDetailsPage } from './pages/OfferDetailsPage';
import { ProfilePage } from './pages/ProfilePage';
import { SessionsPage } from './pages/SessionsPage';
import { WalletPage } from './pages/WalletPage';
import { api, ApiError, getAuthToken, setAuthToken } from './services/api';
import type {
  AchievementItem,
  AppNotification,
  AuthMember,
  Booking,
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
  PageView,
  RecommendationItem,
  UnreadMessagesSummary,
  WalletSummary,
} from './types';

const DEMO_MEMBER_IDS = new Set([
  'mem-ankit',
  'mem-rahul',
  'mem-priya',
  'mem-aman',
  'mem-neha',
]);

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('skillswap-theme');
    return saved !== 'light';
  });

  const [currentPage, setCurrentPage] = useState<PageView>('home');
  const [previousPage, setPreviousPage] = useState<PageView>('marketplace');
  const [members, setMembers] = useState<Member[]>([]);
  const [currentMemberId, setCurrentMemberId] = useState<string>(() => {
    return localStorage.getItem('skillswap-member-id') || 'mem-rahul';
  });
  const [authMember, setAuthMember] = useState<AuthMember | null>(null);
  const [demoModeEnabled, setDemoModeEnabled] = useState<boolean>(true);
  const signedOutRef = useRef<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('login');

  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [mentorOffers, setMentorOffers] = useState<Offer[]>([]);
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [learnerLeaderboard, setLearnerLeaderboard] = useState<LearnerLeaderboardEntry[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [analytics, setAnalytics] = useState<MemberAnalytics | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [memberInterests, setMemberInterests] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadMessages, setUnreadMessages] = useState<UnreadMessagesSummary | null>(null);

  const [filters, setFilters] = useState<OfferFilters>({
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

  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [offerLoadError, setOfferLoadError] = useState<string | null>(null);
  const [selectedOfferReviewsSummary, setSelectedOfferReviewsSummary] =
    useState<OfferReviewsSummary | null>(null);
  const [similarOffers, setSimilarOffers] = useState<Offer[]>([]);

  const [mentorProfile, setMentorProfile] = useState<MentorProfileData | null>(null);
  const [loadingMentorProfile, setLoadingMentorProfile] = useState<boolean>(false);

  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);
  const [chatBooking, setChatBooking] = useState<Booking | null>(null);

  const [loadingMemberData, setLoadingMemberData] = useState<boolean>(true);
  const [loadingOffers, setLoadingOffers] = useState<boolean>(true);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState<boolean>(true);
  const [bookingSubmitting, setBookingSubmitting] = useState<boolean>(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState<boolean>(false);
  const [resetting, setResetting] = useState<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('skillswap-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('skillswap-theme', 'light');
    }
  }, [darkMode]);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ id: String(Date.now()), type, message });
  }, []);

  const loadGlobalMetrics = useCallback(async () => {
    setLoadingLeaderboard(true);
    try {
      const [catsData, statsData, lbData, learnerLbData] = await Promise.all([
        api.getCategories(),
        api.getStats(),
        api.getLeaderboard(),
        api.getLearnerLeaderboard(),
      ]);
      setCategories(catsData);
      setStats(statsData);
      setLeaderboard(lbData);
      setLearnerLeaderboard(learnerLbData);
    } catch {
      // Non-fatal; individual views also surface errors
    } finally {
      setLoadingLeaderboard(false);
    }
  }, []);

  const clearPrivateMemberState = useCallback(() => {
    setWallet(null);
    setBookings([]);
    setMentorOffers([]);
    setRecommendations([]);
    setAnalytics(null);
    setAchievements([]);
    setMemberInterests([]);
    setNotifications([]);
    setUnreadMessages(null);
  }, []);

  const loadUnreadAndNotifications = useCallback(async (memberId: string) => {
    if (!memberId || !getAuthToken()) return;
    try {
      const [notifsData, unreadData] = await Promise.all([
        api.getNotifications(memberId),
        api.getUnreadMessages(memberId),
      ]);
      setNotifications(notifsData);
      setUnreadMessages(unreadData);
    } catch {
      // ignore transient polling failure
    }
  }, []);

  const loadMembersAndActiveState = useCallback(
    async (memberIdToLoad: string) => {
      setLoadingMemberData(true);
      try {
        const [healthData, membersList] = await Promise.all([
          api.getHealth(),
          api.getMembers(),
        ]);
        setDemoModeEnabled(Boolean(healthData.demo_mode));
        setMembers(membersList);

        const resolvedId = membersList.some((m) => m.id === memberIdToLoad)
          ? memberIdToLoad
          : membersList[0]?.id || '';

        let authedId = '';
        if (!getAuthToken() && healthData.demo_mode && !signedOutRef.current && resolvedId) {
          const demoTarget = DEMO_MEMBER_IDS.has(resolvedId) ? resolvedId : 'mem-rahul';
          const session = await api.startDemoSession(demoTarget);
          setAuthToken(session.access_token);
          setAuthMember(session.member);
          authedId = session.member.id;
        }

        if (!getAuthToken()) {
          clearPrivateMemberState();
          return;
        }

        const meData = await api.getMe();
        setAuthMember(meData);
        authedId = meData.id;

        setCurrentMemberId(authedId);
        if (DEMO_MEMBER_IDS.has(authedId)) {
          localStorage.setItem('skillswap-member-id', authedId);
        }

        const [
          walletData,
          bookingsData,
          mentorOffersData,
          recData,
          analyticsData,
          achData,
          interestsData,
          notifsData,
          unreadData,
        ] = await Promise.all([
          api.getWallet(authedId),
          api.getMemberBookings(authedId, 'all'),
          api.getOffers({ mentor_id: authedId }),
          api.getRecommendations(authedId),
          api.getAnalytics(authedId),
          api.getAchievements(authedId),
          api.getMemberInterests(authedId),
          api.getNotifications(authedId),
          api.getUnreadMessages(authedId),
        ]);
        setWallet(walletData);
        setBookings(bookingsData);
        setMentorOffers(mentorOffersData);
        setRecommendations(recData);
        setAnalytics(analyticsData);
        setAchievements(achData);
        setMemberInterests(interestsData);
        setNotifications(notifsData);
        setUnreadMessages(unreadData);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setAuthToken(null);
          setAuthMember(null);
          clearPrivateMemberState();
        } else {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to load member data.'
          );
        }
      } finally {
        setLoadingMemberData(false);
      }
    },
    [clearPrivateMemberState, showToast]
  );

  const loadOffers = useCallback(
    async (activeFilters: OfferFilters) => {
      setLoadingOffers(true);
      try {
        const list = await api.getOffers(activeFilters);
        setOffers(list);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Failed to load marketplace offers.'
        );
      } finally {
        setLoadingOffers(false);
      }
    },
    [showToast]
  );

  const loadOfferDetails = useCallback(
    async (offerId: string) => {
      setOfferLoadError(null);
      try {
        const [offerData, reviewsSummaryData, similarData] = await Promise.all([
          api.getOffer(offerId),
          api.getOfferReviewsSummary(offerId),
          api.getSimilarOffers(offerId),
        ]);
        setSelectedOffer(offerData);
        setSelectedOfferReviewsSummary(reviewsSummaryData);
        setSimilarOffers(similarData);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Failed to load offer details.';
        setOfferLoadError(msg);
        showToast('error', msg);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadMembersAndActiveState(currentMemberId);
    loadGlobalMetrics();
  }, [currentMemberId, loadMembersAndActiveState, loadGlobalMetrics]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadOffers(filters);
    }, 150);
    return () => clearTimeout(timer);
  }, [filters, loadOffers]);

  useEffect(() => {
    if (!authMember?.id) return;
    const interval = setInterval(() => {
      loadUnreadAndNotifications(authMember.id);
    }, 10000);
    return () => clearInterval(interval);
  }, [authMember?.id, loadUnreadAndNotifications]);

  const handleSelectMember = async (nextMemberId: string) => {
    setToast(null);
    setChatBooking(null);
    if (!DEMO_MEMBER_IDS.has(nextMemberId)) return;
    try {
      const session = await api.startDemoSession(nextMemberId);
      signedOutRef.current = false;
      setAuthToken(session.access_token);
      setAuthMember(session.member);
      setCurrentMemberId(session.member.id);
      localStorage.setItem('skillswap-member-id', session.member.id);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not switch demo member.'
      );
    }
  };

  const handleLogin = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    signedOutRef.current = false;
    setAuthToken(res.access_token);
    setAuthMember(res.member);
    setCurrentMemberId(res.member.id);
    showToast('success', `Welcome back, ${res.member.name}!`);
    return res;
  };

  const handleRegister = async (payload: {
    name: string;
    email: string;
    password: string;
    department: string;
    year_of_study: string;
    bio: string;
  }) => {
    const res = await api.register(payload);
    signedOutRef.current = false;
    setAuthToken(res.access_token);
    setAuthMember(res.member);
    setCurrentMemberId(res.member.id);
    showToast('success', `Welcome ${res.member.name}! Your account is active with 10 free credits.`);
    return res;
  };

  const handleSignOut = () => {
    signedOutRef.current = true;
    setAuthToken(null);
    setAuthMember(null);
    setChatBooking(null);
    clearPrivateMemberState();
    showToast('success', 'Signed out. Browse Marketplace or sign in anytime.');
  };

  const handleUpdateProfile = async (payload: {
    name: string;
    department: string;
    year_of_study: string;
    bio: string;
    teaching_experience: string;
  }) => {
    try {
      const updated = await api.updateMe(payload);
      setAuthMember(updated);
      await loadMembersAndActiveState(updated.id);
      showToast('success', 'Profile details updated.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to update profile.'
      );
      throw err;
    }
  };

  const handleSelectOffer = async (offerId: string) => {
    setToast(null);
    setPreviousPage(currentPage);
    setSelectedOfferId(offerId);
    setSelectedOffer(null);
    setOfferLoadError(null);
    setSelectedOfferReviewsSummary(null);
    setSimilarOffers([]);
    setCurrentPage('offer-details');
    await loadOfferDetails(offerId);
  };

  const handleSelectMentor = async (mentorId: string) => {
    setToast(null);
    setPreviousPage(currentPage);
    setMentorProfile(null);
    setLoadingMentorProfile(true);
    setCurrentPage('mentor-profile');
    try {
      const data = await api.getMentorProfile(mentorId);
      setMentorProfile(data);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load mentor profile.'
      );
    } finally {
      setLoadingMentorProfile(false);
    }
  };

  const handleExploreCategory = (categoryName: string) => {
    setToast(null);
    setFilters((prev) => ({
      ...prev,
      category: categoryName,
      search: '',
    }));
    setCurrentPage('marketplace');
  };

  const handleGlobalSearch = (query: string) => {
    setToast(null);
    setFilters((prev) => ({
      ...prev,
      search: query,
    }));
    setCurrentPage('marketplace');
  };

  const handleBookSlot = async (offerId: string, slotId: string) => {
    if (!authMember || !getAuthToken()) {
      setAuthModalTab('login');
      setAuthModalOpen(true);
      showToast('error', 'Please sign in or register to book a session.');
      return;
    }
    setBookingSubmitting(true);
    setToast(null);
    try {
      const booking = await api.createBooking({
        learner_id: currentMemberId,
        offer_id: offerId,
        slot_id: slotId,
      });
      setConfirmedBooking(booking);
      await Promise.all([
        loadMembersAndActiveState(currentMemberId),
        loadOffers(filters),
        loadOfferDetails(offerId),
        loadGlobalMetrics(),
      ]);
      const msg = `Booked '${booking.skill_title}' with ${booking.mentor_name}. ${booking.credits_cost} credits deducted.`;
      showToast('success', msg);
      setCurrentPage('booking-confirmation');
    } catch (err) {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Booking failed.';
      showToast('error', msg);
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const updated = await api.cancelBooking(bookingId, currentMemberId);
      await Promise.all([
        loadMembersAndActiveState(currentMemberId),
        loadOffers(filters),
        loadGlobalMetrics(),
      ]);
      const msg = `Cancelled '${updated.skill_title}'. ${updated.refund_amount} ${
        updated.refund_amount === 1 ? 'credit' : 'credits'
      } refunded.`;
      showToast('success', msg);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not cancel booking.'
      );
      throw err;
    }
  };

  const handleCompleteBooking = async (bookingId: string) => {
    try {
      const updated = await api.completeBooking(bookingId, currentMemberId);
      await Promise.all([
        loadMembersAndActiveState(currentMemberId),
        loadGlobalMetrics(),
      ]);
      const msg = `Completed '${updated.skill_title}'. +${updated.credits_cost} credits earned!`;
      showToast('success', msg);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Could not mark session completed.'
      );
      throw err;
    }
  };

  const handleRateBooking = async (
    bookingId: string,
    stars: number,
    comment: string
  ) => {
    try {
      await api.rateBooking(bookingId, {
        learner_id: currentMemberId,
        stars,
        comment,
      });
      await Promise.all([
        loadMembersAndActiveState(currentMemberId),
        loadOffers(filters),
        loadGlobalMetrics(),
      ]);
      if (selectedOfferId) {
        await loadOfferDetails(selectedOfferId);
      }
      showToast('success', `Submitted ${stars}-star rating. Marketplace ratings updated.`);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to submit rating.'
      );
      throw err;
    }
  };

  const handleCreateOffer = async (payload: {
    mentor_id: string;
    title: string;
    category: string;
    description: string;
    level: 'Beginner' | 'Intermediate' | 'Advanced';
    duration_minutes: 30 | 60;
    credit_cost: number;
    slot_start_times: string[];
    learning_outcomes?: string[];
  }) => {
    const created = await api.createOffer(payload);
    await Promise.all([
      loadMembersAndActiveState(currentMemberId),
      loadOffers(filters),
      loadGlobalMetrics(),
    ]);
    showToast('success', `Published '${created.title}' to the Skill Marketplace.`);
  };

  const handleUpdateOffer = async (
    offerId: string,
    payload: {
      title: string;
      category: string;
      description: string;
      level: 'Beginner' | 'Intermediate' | 'Advanced';
      credit_cost: number;
    }
  ) => {
    if (!currentMemberId) return;
    const updated = await api.updateOffer(offerId, {
      mentor_id: currentMemberId,
      ...payload,
    });
    await Promise.all([
      loadMembersAndActiveState(currentMemberId),
      loadOffers(filters),
      loadGlobalMetrics(),
    ]);
    showToast('success', `Updated '${updated.title}'.`);
  };

  const handleDeleteOffer = async (offerId: string) => {
    if (!currentMemberId) return;
    try {
      await api.deleteOffer(offerId, currentMemberId);
      await Promise.all([
        loadMembersAndActiveState(currentMemberId),
        loadOffers(filters),
        loadGlobalMetrics(),
      ]);
      showToast('success', 'Skill offer deleted.');
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete skill offer.'
      );
      throw err;
    }
  };

  const handleAddOfferSlots = async (offerId: string, slotStartTimes: string[]) => {
    if (!currentMemberId) return;
    const updated = await api.addOfferSlots(offerId, {
      mentor_id: currentMemberId,
      slot_start_times: slotStartTimes,
    });
    await Promise.all([
      loadMembersAndActiveState(currentMemberId),
      loadOffers(filters),
      loadGlobalMetrics(),
    ]);
    showToast('success', `Added open IST slot to '${updated.title}'.`);
  };

  const handleDeleteOfferSlot = async (offerId: string, slotId: string) => {
    if (!currentMemberId) return;
    const updated = await api.deleteOfferSlot(offerId, slotId, currentMemberId);
    await Promise.all([
      loadMembersAndActiveState(currentMemberId),
      loadOffers(filters),
      loadGlobalMetrics(),
    ]);
    showToast('success', `Removed unbooked slot from '${updated.title}'.`);
  };

  const handleUpdateInterests = async (nextCategories: string[]) => {
    if (!currentMemberId) return;
    const saved = await api.updateMemberInterests(currentMemberId, nextCategories);
    setMemberInterests(saved);
    const recData = await api.getRecommendations(currentMemberId);
    setRecommendations(recData);
    showToast('success', 'Learning interests saved. Recommendations updated.');
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    if (!currentMemberId) return;
    await api.markNotificationRead(notificationId, currentMemberId);
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!currentMemberId) return;
    await api.markAllNotificationsRead(currentMemberId);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemoData();
      setConfirmedBooking(null);
      setSelectedOfferId(null);
      setSelectedOffer(null);
      setChatBooking(null);
      const nextDemoId = DEMO_MEMBER_IDS.has(currentMemberId)
        ? currentMemberId
        : 'mem-rahul';
      const session = await api.startDemoSession(nextDemoId);
      signedOutRef.current = false;
      setAuthToken(session.access_token);
      setAuthMember(session.member);
      setCurrentMemberId(session.member.id);
      await Promise.all([
        loadMembersAndActiveState(session.member.id),
        loadOffers(filters),
        loadGlobalMetrics(),
      ]);
      setResetDialogOpen(false);
      setCurrentPage('home');
      showToast(
        'success',
        'Demo dataset reset to 5 members (10 credits each) and 32 skill offers across 20 categories.'
      );
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to reset demo data.'
      );
    } finally {
      setResetting(false);
    }
  };

  const currentMember =
    authMember
      ? members.find((m) => m.id === authMember.id) || authMember
      : null;
  const mentorBookings = bookings.filter((b) => b.mentor_id === currentMember?.id);
  const mentorLeaderboardEntry =
    currentMember
      ? leaderboard.find((entry) => entry.member_id === currentMember.id) || null
      : null;

  const handleOpenAuth = useCallback((tab: 'login' | 'register') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const handleChatMessagesRead = useCallback(() => {
    if (currentMemberId) {
      loadUnreadAndNotifications(currentMemberId);
    }
  }, [currentMemberId, loadUnreadAndNotifications]);

  return (
    <MotionConfig reducedMotion="user">
      <Layout
        currentPage={currentPage}
        onNavigate={(page) => {
          setToast(null);
          setCurrentPage(page);
        }}
        members={members}
        currentMember={currentMember}
        authMember={authMember}
        demoModeEnabled={demoModeEnabled}
        onSelectMember={handleSelectMember}
        onOpenAuth={(tab) => {
          setAuthModalTab(tab);
          setAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onRequestResetDemo={() => setResetDialogOpen(true)}
        notifications={notifications}
        onMarkNotificationRead={handleMarkNotificationRead}
        onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        unreadMessagesCount={unreadMessages?.total_unread ?? 0}
        onGlobalSearch={handleGlobalSearch}
      >
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />

        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {currentPage === 'home' && (
              <LandingPage
                stats={stats}
                categories={categories}
                featuredOffers={offers}
                onNavigate={setCurrentPage}
                onSelectOffer={handleSelectOffer}
                onExploreCategory={handleExploreCategory}
                onSelectMentor={handleSelectMentor}
              />
            )}

            {currentPage === 'dashboard' && (
              <DashboardPage
                member={currentMember}
                wallet={wallet}
                bookings={bookings}
                analytics={analytics}
                recommendations={recommendations}
                achievements={achievements}
                categories={categories}
                memberInterests={memberInterests}
                loading={loadingMemberData}
                onNavigate={setCurrentPage}
                onSelectOffer={handleSelectOffer}
                onUpdateInterests={handleUpdateInterests}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'marketplace' && (
              <MarketplacePage
                offers={offers}
                categories={categories}
                currentMember={currentMember}
                filters={filters}
                loading={loadingOffers}
                onFiltersChange={setFilters}
                onSelectOffer={handleSelectOffer}
                onSelectMentor={handleSelectMentor}
              />
            )}

            {currentPage === 'offer-details' && (
              <OfferDetailsPage
                offer={selectedOffer}
                offerLoadError={offerLoadError}
                reviewsSummary={selectedOfferReviewsSummary}
                similarOffers={similarOffers}
                currentMember={currentMember}
                bookingSubmitting={bookingSubmitting}
                onBack={() =>
                  setCurrentPage(
                    previousPage === 'offer-details' ||
                      previousPage === 'booking-confirmation'
                      ? 'marketplace'
                      : previousPage
                  )
                }
                onBookSlot={handleBookSlot}
                onSelectOffer={handleSelectOffer}
                onSelectMentor={handleSelectMentor}
              />
            )}

            {currentPage === 'mentor-profile' && (
              <MentorProfilePage
                profile={mentorProfile}
                loading={loadingMentorProfile}
                onBack={() =>
                  setCurrentPage(
                    previousPage === 'mentor-profile' ? 'marketplace' : previousPage
                  )
                }
                onSelectOffer={handleSelectOffer}
              />
            )}

            {currentPage === 'booking-confirmation' && (
              <BookingConfirmationPage
                booking={confirmedBooking}
                currentMember={currentMember}
                onNavigate={setCurrentPage}
              />
            )}

            {currentPage === 'wallet' && (
              <WalletPage
                wallet={wallet}
                loading={loadingMemberData}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'sessions' && (
              <SessionsPage
                bookings={bookings}
                currentMember={currentMember}
                unreadMessages={unreadMessages}
                loading={loadingMemberData}
                onCancelBooking={handleCancelBooking}
                onRateBooking={handleRateBooking}
                onOpenChat={(b) => setChatBooking(b)}
                onNavigate={setCurrentPage}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'mentor-desk' && (
              <MentorDeskPage
                currentMember={currentMember}
                categories={categories}
                mentorOffers={mentorOffers}
                mentorBookings={mentorBookings}
                unreadMessages={unreadMessages}
                wallet={wallet}
                mentorStats={mentorLeaderboardEntry}
                onCreateOffer={handleCreateOffer}
                onUpdateOffer={handleUpdateOffer}
                onDeleteOffer={handleDeleteOffer}
                onAddOfferSlots={handleAddOfferSlots}
                onDeleteOfferSlot={handleDeleteOfferSlot}
                onCompleteBooking={handleCompleteBooking}
                onOpenChat={(b) => setChatBooking(b)}
                onNavigate={setCurrentPage}
                onSelectMentor={handleSelectMentor}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'calendar' && (
              <CalendarPage
                bookings={bookings}
                currentMember={currentMember}
                onNavigate={setCurrentPage}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'leaderboard' && (
              <LeaderboardPage
                entries={leaderboard}
                learnerEntries={learnerLeaderboard}
                loading={loadingLeaderboard}
                currentMemberId={currentMember?.id}
                onSelectMentor={handleSelectMentor}
              />
            )}

            {currentPage === 'profile' && (
              <ProfilePage
                member={currentMember}
                authMember={authMember}
                wallet={wallet}
                offers={mentorOffers}
                bookings={bookings}
                notifications={notifications}
                achievements={achievements}
                memberInterests={memberInterests}
                onNavigate={setCurrentPage}
                onSelectOffer={handleSelectOffer}
                onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
                onUpdateProfile={handleUpdateProfile}
                onOpenAuth={handleOpenAuth}
              />
            )}

            {currentPage === 'about' && <AboutPage onNavigate={setCurrentPage} />}
          </motion.div>
        </AnimatePresence>

        <BookingChatModal
          booking={chatBooking}
          currentMember={currentMember}
          onClose={() => setChatBooking(null)}
          onMessagesRead={handleChatMessagesRead}
        />

        <AuthModal
          open={authModalOpen}
          initialTab={authModalTab}
          demoModeEnabled={demoModeEnabled}
          demoMembers={members}
          onClose={() => setAuthModalOpen(false)}
          onLogin={handleLogin}
          onRegister={handleRegister}
          onDemoLogin={handleSelectMember}
        />

        <ConfirmDialog
          open={resetDialogOpen}
          title="Reset Demo Data?"
          description="This will restore all 5 demo members to 10 starting credits, clear bookings, messages, and notifications, and re-seed all 32 sample skill offers across 20 categories with fresh 7-day slots."
          confirmLabel="Reset Demo Data"
          tone="danger"
          loading={resetting}
          onConfirm={handleResetDemo}
          onCancel={() => setResetDialogOpen(false)}
        />
      </Layout>
    </MotionConfig>
  );
}
