
import React, { useState, useEffect } from 'react';
import { 
  Plus, Trash2, Edit, Save, X, Tag, Calendar, 
  Hash, Percent, DollarSign, AlertCircle, Loader2,
  CheckCircle2, ToggleLeft, ToggleRight
} from 'lucide-react';
import { Coupon } from '../types';
import { api } from '../services/api';
import { RippleButton } from './RippleButton';
import { MobileInteractionWrapper } from './MobileInteractionWrapper';

export const AdminCoupons: React.FC = () => {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Partial<Coupon> | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error', message: string } | null>(null);

  useEffect(() => {
    loadCoupons();
  }, []);

  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
  };

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const data = await api.getAdminCoupons();
      setCoupons(Array.isArray(data) ? data : []);
    } catch (err: any) {
      console.error('Failed to load coupons:', err);
      const msg = err.message || 'Failed to load coupons from neural core';
      showNotification('error', msg);
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddCoupon = () => {
    setEditingCoupon({
      code: '',
      discountType: 'PERCENTAGE',
      discountValue: 10,
      expiryDate: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days from now
      usageLimit: 0,
      isActive: true
    });
    setIsModalOpen(true);
  };

  const handleEditCoupon = (coupon: Coupon) => {
    setEditingCoupon({ ...coupon });
    setIsModalOpen(true);
  };

  const handleDeleteCoupon = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this coupon?')) return;
    try {
      await api.deleteCoupon(id);
      setCoupons(prev => prev.filter(c => c.id !== id));
      showNotification('success', 'Coupon purged from system');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to delete coupon');
    }
  };

  const handleToggleStatus = async (coupon: Coupon) => {
    try {
      await api.updateCoupon(coupon.id, { isActive: !coupon.isActive });
      setCoupons(prev => prev.map(c => c.id === coupon.id ? { ...c, isActive: !c.isActive } : c));
      showNotification('success', `Coupon ${!coupon.isActive ? 'activated' : 'deactivated'}`);
    } catch (err: any) {
      showNotification('error', 'Failed to update status');
    }
  };

  const handleSave = async () => {
    if (!editingCoupon?.code || !editingCoupon?.discountValue) {
      showNotification('error', 'Incomplete data: Code and Value required');
      return;
    }

    setIsSaving(true);
    try {
      if (editingCoupon.id) {
        const updated = await api.updateCoupon(editingCoupon.id, editingCoupon);
        setCoupons(prev => prev.map(c => c.id === updated.id ? updated : c));
        showNotification('success', 'Coupon parameters updated');
      } else {
        const created = await api.createCoupon(editingCoupon);
        setCoupons(prev => [created, ...prev]);
        showNotification('success', 'New coupon provisioned');
      }
      setIsModalOpen(false);
      setEditingCoupon(null);
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to save coupon');
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-40">
        <Loader2 className="text-amber-500 animate-spin" size={40} />
      </div>
    );
  }

  return (
    <div className="space-y-8 relative">
      {/* Notifications */}
      {notification && (
        <div className={`fixed top-24 right-8 z-[300] flex items-center gap-3 px-6 py-4 rounded-2xl border backdrop-blur-xl shadow-2xl animate-in slide-in-from-right-10 duration-500 ${
          notification.type === 'success' 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
        }`}>
          {notification.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span className="text-[10px] font-black uppercase tracking-widest">{notification.message}</span>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h3 className="text-2xl font-black text-[var(--text-primary)] uppercase tracking-tight">Active Promo Codes</h3>
        <RippleButton 
          onClick={handleAddCoupon}
          className="bg-amber-500 text-stone-900 px-6 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-amber-400 transition-all flex items-center gap-2"
        >
          <Plus size={16} /> Create Coupon
        </RippleButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.isArray(coupons) && coupons.map(coupon => (
          <MobileInteractionWrapper key={coupon.id} type="card">
            <div className={`neural-card p-6 rounded-[2rem] border transition-all ${coupon.isActive ? 'border-[var(--glass-border)] bg-[var(--glass-card-bg)]' : 'border-rose-500/20 bg-rose-500/5 opacity-60'}`}>
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl ${coupon.isActive ? 'bg-amber-500/10 text-amber-500' : 'bg-rose-500/10 text-rose-500'}`}>
                    <Tag size={20} />
                  </div>
                  <div>
                    <h4 className="text-xl font-black text-[var(--text-primary)] uppercase tracking-tight">{coupon.code}</h4>
                    <p className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest">
                      {coupon.discountType === 'PERCENTAGE' ? `${coupon.discountValue}% OFF` : `₹${coupon.discountValue} OFF`}
                    </p>
                  </div>
                </div>
                <RippleButton 
                  onClick={() => handleToggleStatus(coupon)}
                  className={`p-2 rounded-lg transition-colors ${coupon.isActive ? 'text-emerald-500 hover:bg-emerald-500/10' : 'text-rose-500 hover:bg-rose-500/10'}`}
                >
                  {coupon.isActive ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                </RippleButton>
              </div>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-[var(--text-secondary)]">Expiry</span>
                  <span className="text-[var(--text-primary)]">{new Date(coupon.expiryDate).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                  <span className="text-[var(--text-secondary)]">Usage</span>
                  <span className="text-[var(--text-primary)]">{coupon.usageCount} / {coupon.usageLimit === 0 ? '∞' : coupon.usageLimit}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <RippleButton 
                  onClick={() => handleEditCoupon(coupon)}
                  className="py-3 rounded-xl bg-[var(--surface-elevated)] hover:bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-black text-[9px] uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                  <Edit size={14} /> Edit
                </RippleButton>
                <RippleButton 
                  onClick={() => handleDeleteCoupon(coupon.id)}
                  className="py-3 rounded-xl bg-[var(--surface-elevated)] hover:bg-rose-500 text-[var(--text-secondary)] hover:text-white font-black text-[9px] uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={14} /> Delete
                </RippleButton>
              </div>
            </div>
          </MobileInteractionWrapper>
        ))}
      </div>

      {/* Coupon Modal */}
      {isModalOpen && editingCoupon && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="glass-slab w-full max-w-md rounded-[2.5rem] border border-[var(--glass-border)] bg-[var(--bg-deep)] p-8 space-y-8 animate-in zoom-in-95">
            <div className="flex justify-between items-center">
              <h3 className="text-xl font-black text-[var(--text-primary)] uppercase tracking-tight">
                {editingCoupon.id ? 'Edit Coupon' : 'Create New Coupon'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                <X size={24} />
              </button>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Coupon Code</label>
                <div className="relative">
                  <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/50" size={18} />
                  <input 
                    type="text" 
                    value={editingCoupon.code}
                    onChange={e => {
                      const val = e.target.value.toUpperCase();
                      if (/^[A-Z0-9]*$/.test(val)) {
                        setEditingCoupon({ ...editingCoupon, code: val });
                      }
                    }}
                    className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-2xl py-4 pl-12 pr-4 text-[var(--text-primary)] font-bold uppercase outline-none focus:border-amber-500 transition-all"
                    placeholder="e.g. SAVE20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Type</label>
                  <select 
                    value={editingCoupon.discountType}
                    onChange={e => setEditingCoupon({ ...editingCoupon, discountType: e.target.value as any })}
                    className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-2xl py-4 px-4 text-[var(--text-primary)] font-bold outline-none focus:border-amber-500 transition-all"
                  >
                    <option value="PERCENTAGE">Percentage</option>
                    <option value="FIXED">Fixed Amount</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Value</label>
                  <div className="relative">
                    {editingCoupon.discountType === 'PERCENTAGE' ? (
                      <Percent className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/50" size={18} />
                    ) : (
                      <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/50" size={18} />
                    )}
                    <input 
                      type="number" 
                      value={editingCoupon.discountValue}
                      onChange={e => setEditingCoupon({ ...editingCoupon, discountValue: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-2xl py-4 pl-12 pr-4 text-[var(--text-primary)] font-bold outline-none focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Expiry Date</label>
                  <div className="relative">
                    <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/50" size={18} />
                    <input 
                      type="date" 
                      value={new Date(editingCoupon.expiryDate || 0).toISOString().split('T')[0]}
                      onChange={e => setEditingCoupon({ ...editingCoupon, expiryDate: new Date(e.target.value).getTime() })}
                      className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-2xl py-4 pl-12 pr-4 text-[var(--text-primary)] font-bold outline-none focus:border-amber-500 transition-all"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Usage Limit</label>
                  <input 
                    type="number" 
                    value={editingCoupon.usageLimit}
                    onChange={e => setEditingCoupon({ ...editingCoupon, usageLimit: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-2xl py-4 px-4 text-[var(--text-primary)] font-bold outline-none focus:border-amber-500 transition-all"
                    placeholder="0 for unlimited"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-4 rounded-xl font-black text-[10px] uppercase tracking-widest bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1 py-4 rounded-xl font-black text-[10px] uppercase tracking-widest bg-amber-500 text-stone-900 hover:bg-amber-400 transition-all shadow-lg flex items-center justify-center gap-2"
              >
                {isSaving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                {editingCoupon.id ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
