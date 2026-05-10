import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Loader2, Activity } from 'lucide-react';

export const History: React.FC = () => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setLoading(true);
    const data = await api.getAdminHistory();
    setHistory(data);
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="animate-spin text-amber-500" size={32} />
        </div>
      ) : (
        <div className="glass-slab rounded-[2rem] border border-[var(--glass-border)] overflow-hidden">
          <table className="w-full text-left">
            <thead className="bg-[var(--surface-elevated)] text-[var(--text-secondary)] text-[10px] font-black uppercase tracking-widest">
              <tr>
                <th className="p-6">Action</th>
                <th className="p-6">User</th>
                <th className="p-6">Description</th>
                <th className="p-6">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--glass-border)]">
              {history.map((log, index) => (
                <tr key={index} className="hover:bg-[var(--surface-hover)] transition-colors">
                  <td className="p-6 text-sm font-bold text-amber-500 uppercase">{log.action}</td>
                  <td className="p-6 text-sm text-[var(--text-primary)]">{log.user}</td>
                  <td className="p-6 text-sm text-[var(--text-secondary)]">{log.description}</td>
                  <td className="p-6 text-xs text-[var(--text-tertiary)]">{new Date(log.timestamp).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
