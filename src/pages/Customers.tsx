import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { User } from '../types';
import { Search, Filter, User as UserIcon, Shield, X, Loader2 } from 'lucide-react';

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    setLoading(true);
    const data = await api.getAdminCustomers();
    setCustomers(data);
    setLoading(false);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const data = await api.searchCustomers(searchQuery);
    setCustomers(data);
    setLoading(false);
  };

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const indexOfLastCustomer = currentPage * itemsPerPage;
  const indexOfFirstCustomer = indexOfLastCustomer - itemsPerPage;
  const currentCustomers = customers.slice(indexOfFirstCustomer, indexOfLastCustomer);
  const totalPages = Math.ceil(customers.length / itemsPerPage);

  const handleStatusChange = async (id: string, status: 'ACTIVE' | 'BLOCKED') => {
    await api.updateCustomerStatus(id, status);
    loadCustomers();
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('Are you sure you want to delete this customer?')) {
      await api.deleteCustomer(id);
      loadCustomers();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search customers..."
            className="bg-[var(--input-bg)] border border-[var(--glass-border)] rounded-xl px-4 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-amber-500"
          />
          <button type="submit" className="bg-[var(--text-primary)] text-[var(--bg-deep)] px-4 py-2 rounded-xl font-black text-xs uppercase tracking-widest">
            <Search size={16} />
          </button>
        </form>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-amber-500" size={32} />
        </div>
      ) : (
        <div className="glass-slab rounded-[2rem] border border-[var(--glass-border)] overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[var(--surface-elevated)] text-[var(--text-secondary)] text-[10px] font-black uppercase tracking-widest">
              <tr>
                <th className="p-6">Name</th>
                <th className="p-6">Email</th>
                <th className="p-6">Phone</th>
                <th className="p-6">Bookings</th>
                <th className="p-6">Status</th>
                <th className="p-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {currentCustomers.map(customer => (
                <tr key={customer.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                  <td className="p-6 text-sm font-bold text-[var(--text-primary)]">{customer.name}</td>
                  <td className="p-6 text-sm text-[var(--text-secondary)]">{customer.email}</td>
                  <td className="p-6 text-sm text-[var(--text-secondary)]">{customer.phone}</td>
                  <td className="p-6 text-sm text-[var(--text-secondary)]">{customer.totalBookings || 0}</td>
                  <td className="p-6">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${customer.status === 'ACTIVE' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                      {customer.status}
                    </span>
                  </td>
                  <td className="p-6 flex gap-2">
                    <button onClick={() => handleStatusChange(customer.id, customer.status === 'ACTIVE' ? 'BLOCKED' : 'ACTIVE')} className="text-amber-500 hover:text-amber-600">
                      <Shield size={16} />
                    </button>
                    <button onClick={() => handleDelete(customer.id)} className="text-rose-500 hover:text-rose-600">
                      <X size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="p-6 flex justify-between items-center border-t border-[var(--glass-border)]">
            <button disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} className="text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] disabled:opacity-50">Previous</button>
            <span className="text-xs text-[var(--text-secondary)]">Page {currentPage} of {totalPages}</span>
            <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} className="text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] disabled:opacity-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
};
