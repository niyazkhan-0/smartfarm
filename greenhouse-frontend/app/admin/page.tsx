'use client';

import { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Users, Smartphone, AlertTriangle, Loader2, Inbox, X, Trash2, Mail } from 'lucide-react';
import DeviceRegistry, { DeviceInfo } from '@/app/admin/DeviceRegistry';
import * as adminService from '@/services/adminService';
import type { RootState } from '@/store/store';

function formatAddedTime(createdAt: string): string {
  try {
    const date = new Date(createdAt);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    const diffMonths = Math.floor(diffDays / 30);
    const diffYears = Math.floor(diffDays / 365);
    if (diffYears >= 1) return `Added ${diffYears} year${diffYears > 1 ? 's' : ''} ago`;
    if (diffMonths >= 1) return `Added ${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
    if (diffDays >= 1) return `Added ${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    const diffHours = Math.floor(diffMs / (60 * 60 * 1000));
    if (diffHours >= 1) return `Added ${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return 'Added just now';
  } catch {
    return '—';
  }
}

function mapStatus(status: string | null): 'Online' | 'Offline' | 'Maintenance' {
  if (!status) return 'Offline';
  const s = status.toLowerCase();
  if (s === 'active') return 'Online';
  if (s === 'inactive') return 'Offline';
  return 'Maintenance';
}

function mapAdminDeviceToDeviceInfo(row: adminService.AdminDeviceRow): DeviceInfo {
  return {
    id: row.device_uid,
    name: row.device_name,
    addedTime: formatAddedTime(row.created_at),
    farmer: row.farmer_name ?? '—',
    status: mapStatus(row.status),
    address: row.location ?? '—',
  };
}

export default function SystemOverview() {
  const token = useSelector((state: RootState) => state.auth.token);
  const [stats, setStats] = useState<adminService.AdminStats | null>(null);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [messages, setMessages] = useState<adminService.ContactMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!token) {
      setError('Not authenticated');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [statsRes, devicesRes] = await Promise.all([
        adminService.getAdminStats(token),
        adminService.getAdminDevices(token),
      ]);
      setStats(statsRes);
      setDevices(devicesRes.map(mapAdminDeviceToDeviceInfo));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load data');
      setStats(null);
      setDevices([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const fetchMessages = useCallback(async () => {
    if (!token) return;
    setMessagesLoading(true);
    setMessagesError(null);
    try {
      const list = await adminService.getAdminMessages(token);
      // Keep message_id exactly as returned so delete uses same value (first message may differ)
      setMessages(list);
    } catch (e) {
      setMessagesError(e instanceof Error ? e.message : 'Failed to load messages');
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (inboxOpen) fetchMessages();
  }, [inboxOpen, fetchMessages]);

  const handleDeleteMessage = async (messageId: string) => {
    if (!token) return;
    // Use exact id from list so DB row matches (no trim - first message may have different format)
    setDeletingId(messageId);
    setMessagesError(null);
    try {
      await adminService.deleteAdminMessage(token, messageId);
      await fetchMessages();
    } catch (e) {
      setMessagesError(e instanceof Error ? e.message : 'Failed to delete message');
    } finally {
      setDeletingId(null);
    }
  };

  const handleReply = (msg: adminService.ContactMessage) => {
    const subject = encodeURIComponent(msg.subject ? `Re: ${msg.subject}` : 'Re: Contact form');
    const body = encodeURIComponent(
      `\n\n---\nOriginal message from ${msg.name ?? 'Unknown'} (${msg.user_email}):\n${msg.message}`
    );
    window.location.href = `mailto:${msg.user_email}?subject=${subject}&body=${body}`;
  };

  if (loading && !stats) {
    return (
      <div className="p-6 max-w-6xl mx-auto font-sans bg-[#fafafa] min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
          <p className="text-gray-500">Loading system overview…</p>
        </div>
      </div>
    );
  }

  if (error && !stats) {
    return (
      <div className="p-6 max-w-6xl mx-auto font-sans bg-[#fafafa] min-h-screen">
        <div className="rounded-2xl bg-red-50 border border-red-100 p-6 text-red-700">
          <p className="font-medium">Could not load admin data</p>
          <p className="text-sm mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto font-sans bg-[#fafafa] min-h-screen">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-2xl font-bold text-gray-800">System Overview</h2>
        <button
          type="button"
          onClick={() => setInboxOpen(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 font-medium shadow-sm hover:bg-gray-50 hover:border-gray-300 transition-colors"
        >
          <Inbox className="w-5 h-5 text-gray-500" />
          Inbox
        </button>
      </div>

      {/* Inbox modal */}
      {inboxOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={() => setInboxOpen(false)}>
          <div
            className="bg-white rounded-2xl shadow-xl border border-gray-100 w-full max-w-2xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
              <h3 className="text-lg font-bold text-gray-800">Contact messages</h3>
              <button
                type="button"
                onClick={() => setInboxOpen(false)}
                className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0 px-6 py-4 custom-scrollbar">
              {messagesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                </div>
              ) : messagesError ? (
                <p className="text-red-600 text-sm py-4">{messagesError}</p>
              ) : messages.length === 0 ? (
                <p className="text-gray-500 text-center py-12">No messages yet.</p>
              ) : (
                <ul className="space-y-4">
                  {messages.map((msg) => (
                    <li
                      key={msg.message_id}
                      className="border border-gray-100 rounded-xl p-4 bg-gray-50/50 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-800 truncate">
                            {msg.name ?? '—'} &lt;{msg.user_email}&gt;
                          </p>
                          {msg.subject && (
                            <p className="text-sm text-gray-600 mt-0.5 truncate">Subject: {msg.subject}</p>
                          )}
                          <p className="text-sm text-gray-600 mt-2 line-clamp-3">{msg.message}</p>
                          <p className="text-xs text-gray-400 mt-2">
                            {new Date(msg.created_at).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleReply(msg)}
                            className="p-2 rounded-lg text-gray-500 hover:bg-emerald-50 hover:text-emerald-600 transition-colors"
                            title="Reply (open email)"
                          >
                            <Mail className="w-5 h-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(msg.message_id)}
                            disabled={deletingId === msg.message_id}
                            className="p-2 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-50"
                            title="Delete message"
                          >
                            {deletingId === msg.message_id ? (
                              <Loader2 className="w-5 h-5 animate-spin" />
                            ) : (
                              <Trash2 className="w-5 h-5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Stats Cards - dynamic from backend */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-5 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center text-blue-500 shrink-0">
            <Users className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">Total Users</p>
            <h3 className="text-3xl font-bold text-gray-900">{stats?.totalUsers ?? 0}</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-5 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-500 shrink-0">
            <Smartphone className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">Active Devices</p>
            <h3 className="text-3xl font-bold text-gray-900">{stats?.activeDevices ?? 0}</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-5 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-xl bg-amber-50 flex items-center justify-center text-amber-500 shrink-0">
            <Smartphone className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">Inactive Devices</p>
            <h3 className="text-3xl font-bold text-gray-900">{stats?.inactiveDevices ?? 0}</h3>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex items-center gap-5 hover:shadow-md transition-shadow">
          <div className="w-14 h-14 rounded-xl bg-red-50 flex items-center justify-center text-red-500 shrink-0">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500 mb-1">Critical Alerts</p>
            <h3 className="text-3xl font-bold text-gray-900">{stats?.criticalAlerts ?? 0}</h3>
          </div>
        </div>
      </div>

      {/* Device Registry - dynamic from backend */}
      <DeviceRegistry devices={devices} loading={loading} />
    </div>
  );
}
