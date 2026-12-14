import { MessageSquare, Send, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../services/api';
import type { Booking, BookingMessage, Member } from '../types';
import { formatISTDate, formatISTTime } from '../utils/formatters';

interface BookingChatModalProps {
  booking: Booking | null;
  currentMember: Member | null;
  onClose: () => void;
  onMessagesRead?: () => void;
}

export function BookingChatModal({
  booking,
  currentMember,
  onClose,
  onMessagesRead,
}: BookingChatModalProps) {
  const [messages, setMessages] = useState<BookingMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const onMessagesReadRef = useRef(onMessagesRead);
  onMessagesReadRef.current = onMessagesRead;

  const bookingId = booking?.id ?? null;
  const currentMemberId = currentMember?.id ?? null;

  const loadMessages = useCallback(async () => {
    if (!bookingId || !currentMemberId) return;
    try {
      const data = await api.getBookingMessages(bookingId, currentMemberId);
      setMessages(data);
      setError(null);
      onMessagesReadRef.current?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages.');
    }
  }, [bookingId, currentMemberId]);

  useEffect(() => {
    if (!bookingId || !currentMemberId) {
      setMessages([]);
      setDraft('');
      setError(null);
      return;
    }
    setMessages([]);
    setDraft('');
    setError(null);
    setLoading(true);
    loadMessages().finally(() => setLoading(false));

    const interval = setInterval(() => {
      loadMessages();
    }, 5000);
    return () => clearInterval(interval);
  }, [bookingId, currentMemberId, loadMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!booking || !currentMember) return null;

  const peerName =
    currentMember.id === booking.learner_id
      ? booking.mentor_name
      : booking.learner_name;
  const peerRole =
    currentMember.id === booking.learner_id ? 'Mentor' : 'Learner';

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const sent = await api.sendBookingMessage(
        booking.id,
        currentMember.id,
        draft.trim()
      );
      setMessages((prev) => [...prev, sent]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-chat-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
    >
      <div className="flex h-[540px] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-blue-600 dark:text-blue-400">
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Session Messages · {peerRole}: {peerName}</span>
            </div>
            <h3
              id="booking-chat-title"
              className="mt-0.5 truncate font-display text-base font-bold text-slate-900 dark:text-white"
            >
              {booking.skill_title}
            </h3>
            <p className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {formatISTDate(booking.start_time)} · {formatISTTime(booking.start_time)} IST
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session messages"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages Body */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-950/60">
          {loading ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              Loading conversation...
            </p>
          ) : messages.length === 0 ? (
            <div className="py-12 text-center">
              <MessageSquare className="mx-auto h-7 w-7 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                No messages yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Coordinate prep materials, meeting links, or questions with {peerName}.
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_id === currentMember.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-sm ${
                      isMine
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                  <span className="mt-1 font-mono text-[10px] tabular-nums text-slate-400">
                    {msg.sender_name} · {formatISTTime(msg.created_at)} IST
                  </span>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        {/* Error */}
        {error && (
          <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Message ${peerName}...`}
            maxLength={1000}
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
