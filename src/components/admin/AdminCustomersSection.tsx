import React, {useCallback, useEffect, useState} from 'react';
import {RefreshCw, Search, Users} from 'lucide-react';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  adminFetchCustomersDirectory,
  type AdminCustomerSummary,
} from '../../services/adminService';
import {formatINR} from '../../hooks/usePageMeta';

interface AdminCustomersSectionProps {
  onError: (msg: string) => void;
}

export const AdminCustomersSection: React.FC<AdminCustomersSectionProps> = ({
  onError,
}) => {
  const [customers, setCustomers] = useState<AdminCustomerSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const loadCustomers = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await adminFetchCustomersDirectory(search);
      setCustomers(list);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [search, onError]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  return (
    <div className="space-y-5 animate-admin-in">
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_3px_rgba(2,44,34,0.04)]">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
            <Users className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[#25251F]">
              Registered Customers Directory
            </h2>
            <p className="text-xs text-[#77766F]">
              Customer profiles and verified order totals synced from Supabase Postgres.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, city..."
              className="h-10 pl-9 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs w-64 focus:border-[#064E3B] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadCustomers()}
            className="px-3.5 h-10 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#C6A15B]" />
            Refresh
          </button>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#25251F]">
            Customer Directory Activates With Supabase Auth
          </p>
          <p className="text-xs text-[#77766F] max-w-md mx-auto">
            Configure <code className="text-[#064E3B]">VITE_SUPABASE_URL</code> and{' '}
            <code className="text-[#064E3B]">VITE_SUPABASE_ANON_KEY</code> to view registered customer accounts and order history here.
          </p>
        </div>
      ) : (
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                  <th className="py-3.5 px-4">Customer</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Location</th>
                  <th className="py-3.5 px-4 text-right">Orders</th>
                  <th className="py-3.5 px-4 text-right">Verified Spend</th>
                  <th className="py-3.5 px-4">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EDE3]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#77766F]">
                      Loading customer records...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#77766F]">
                      No registered customers found.
                    </td>
                  </tr>
                ) : (
                  customers.map((c) => (
                    <tr key={c.id} className="hover:bg-[#FAF8F2]/70">
                      <td className="py-3.5 px-4 font-semibold text-[#25251F]">
                        {c.fullName}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="tabular-nums text-[#25251F]">{c.phone || '—'}</p>
                        <p className="text-[11px] text-[#77766F]">{c.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-[#77766F]">
                        {c.city}, {c.state}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-medium">
                        {c.orderCount}
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#064E3B]">
                        {formatINR(c.totalSpent)}
                      </td>
                      <td className="py-3.5 px-4 text-[#77766F] tabular-nums">
                        {new Date(c.joinedAt).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
