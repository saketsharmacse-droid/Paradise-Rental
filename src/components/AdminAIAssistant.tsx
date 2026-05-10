import React, { useState, useRef, useEffect } from 'react';
import { Send, Zap, Loader2, AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { api } from '../services/api';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  action?: any;
  status?: 'pending' | 'success' | 'error';
}

export const AdminAIAssistant: React.FC<{ onActionComplete: () => void }> = ({ onActionComplete }) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'assistant',
      content: 'Hello Admin. I am your AI assistant. You can ask me to add/remove cars, update prices, or show bookings in English, Hindi, or Hinglish.'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: input };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Send to backend for parsing
      const response = await fetch('/api/admin/ai-parse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('paradise_token')}`
        },
        body: JSON.stringify({ prompt: userMsg.content })
      });

      if (!response.ok) throw new Error('Failed to parse command');
      
      const data = await response.json();
      
      if (data.action) {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'assistant',
          content: `I understood your command. Please confirm the action below:`,
          action: data.action,
          status: 'pending'
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: Date.now().toString(),
          role: 'assistant',
          content: data.reply || "I couldn't understand that command. Please try again."
        }]);
      }
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: 'Error communicating with the AI service.'
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmAction = async (msgId: string, action: any) => {
    // Update message status to loading
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: 'pending' } : m));
    setIsLoading(true);

    try {
      // Execute via backend or frontend API
      const response = await fetch('/api/admin/ai-execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('paradise_token')}`
        },
        body: JSON.stringify({ action })
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to execute action');
      }

      const result = await response.json();

      // If action is related to cars, we might need to sync IndexedDB
      if (action.action === 'add_car' && result.car) {
        await api.addCar(result.car);
      } else if (action.action === 'remove_car' && result.carName) {
        const cars = await api.getCars();
        const carToRemove = cars.find(c => c.name.toLowerCase().includes(result.carName.toLowerCase()));
        if (carToRemove) {
          await api.deleteCar(carToRemove.id);
        } else {
          throw new Error(`Car ${result.carName} not found in inventory.`);
        }
      } else if (action.action === 'update_price' && result.carName) {
        const cars = await api.getCars();
        const carToUpdate = cars.find(c => c.name.toLowerCase().includes(result.carName.toLowerCase()));
        if (carToUpdate) {
          let newPrice = carToUpdate.pricePerDay;
          if (result.isAbsoluteSet) {
            newPrice = result.amount;
          } else if (result.isPercentage) {
            newPrice = newPrice + (newPrice * (result.amount / 100));
          } else {
            newPrice = newPrice + result.amount;
          }
          await api.updateCar({ ...carToUpdate, pricePerDay: newPrice });
        } else {
          throw new Error(`Car ${result.carName} not found in inventory.`);
        }
      } else if (action.action === 'update_availability' && result.carName) {
        const cars = await api.getCars();
        const carToUpdate = cars.find(c => c.name.toLowerCase().includes(result.carName.toLowerCase()));
        if (carToUpdate) {
          await api.updateCar({ ...carToUpdate, available: result.available });
        } else {
          throw new Error(`Car ${result.carName} not found in inventory.`);
        }
      }

      let displayContent = `Action executed successfully: ${result.message || 'Done'}`;
      
      if (action.action === 'show_bookings') {
        const bookings = await api.getAllBookings();
        let filteredBookings = bookings;
        if (action.date === 'today') {
           const today = new Date().toISOString().split('T')[0];
           filteredBookings = bookings.filter(b => b.pickupDate === today);
        } else if (action.date === 'tomorrow') {
           const tomorrow = new Date();
           tomorrow.setDate(tomorrow.getDate() + 1);
           const tomorrowStr = tomorrow.toISOString().split('T')[0];
           filteredBookings = bookings.filter(b => b.pickupDate === tomorrowStr);
        }
        displayContent += `\n\nBookings:\n${JSON.stringify(filteredBookings, null, 2)}`;
      } else if (action.action === 'show_revenue') {
        const bookings = await api.getAllBookings();
        const completedBookings = bookings.filter(b => b.status === 'Completed' || b.status === 'Upcoming' || b.status === 'approved');
        const revenue = completedBookings.reduce((acc, b) => acc + (b.totalAmount || 0), 0);
        displayContent += `\n\nRevenue: ₹${revenue.toLocaleString()}`;
      } else if (action.action === 'approve_booking' && action.bookingId) {
        await api.approveBooking(action.bookingId);
      } else if (action.action === 'cancel_booking' && action.bookingId) {
        await api.rejectBooking(action.bookingId, 'Cancelled by Admin AI');
      }

      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: 'success', content: displayContent } : m));
      onActionComplete();
    } catch (error: any) {
      console.error(error);
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: 'error', content: `Failed to execute action: ${error.message}` } : m));
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelAction = (msgId: string) => {
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, status: 'error', content: 'Action cancelled by admin.' } : m));
  };

  return (
    <div className="flex flex-col h-[70vh] glass-slab rounded-[2rem] border border-[var(--glass-border)] overflow-hidden bg-[var(--glass-card-bg)]">
      <div className="p-6 border-b border-[var(--glass-border)] bg-[var(--surface-elevated)] flex items-center gap-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center">
          <Zap size={24} />
        </div>
        <div>
          <h2 className="text-lg font-black text-[var(--text-primary)] uppercase tracking-widest">AI Admin Assistant</h2>
          <p className="text-[10px] text-[var(--text-secondary)] uppercase tracking-[0.2em]">Natural Language Control</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-2xl p-5 ${msg.role === 'user' ? 'bg-[var(--text-primary)] text-[var(--bg-deep)]' : 'bg-[var(--surface-elevated)] border border-[var(--glass-border)] text-[var(--text-primary)]'}`}>
              <div className="text-sm font-medium leading-relaxed whitespace-pre-wrap">{msg.content}</div>
              
              {msg.action && msg.status === 'pending' && (
                <div className="mt-4 p-4 rounded-xl bg-[var(--bg-deep)] border border-[var(--glass-border)]">
                  <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                    <AlertTriangle size={14} /> Action Confirmation
                  </p>
                  <pre className="text-xs font-mono text-[var(--text-secondary)] overflow-x-auto p-2 bg-black/20 rounded-lg mb-4">
                    {JSON.stringify(msg.action, null, 2)}
                  </pre>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => handleConfirmAction(msg.id, msg.action)}
                      className="flex-1 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                      <CheckCircle size={14} /> Confirm
                    </button>
                    <button 
                      onClick={() => handleCancelAction(msg.id)}
                      className="flex-1 py-2 rounded-lg bg-rose-500/20 text-rose-400 hover:bg-rose-500 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                    >
                      <XCircle size={14} /> Cancel
                    </button>
                  </div>
                </div>
              )}
              
              {msg.action && msg.status === 'success' && (
                <div className="mt-3 text-[10px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-1">
                  <CheckCircle size={12} /> Executed
                </div>
              )}
              
              {msg.action && msg.status === 'error' && (
                <div className="mt-3 text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1">
                  <XCircle size={12} /> Cancelled / Failed
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-[var(--surface-elevated)] border border-[var(--glass-border)] rounded-2xl p-5 flex items-center gap-3">
              <Loader2 size={16} className="animate-spin text-amber-500" />
              <span className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest">Processing...</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-6 border-t border-[var(--glass-border)] bg-[var(--surface-elevated)]">
        <div className="relative flex items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Type a command in English, Hindi, or Hinglish..."
            className="w-full bg-[var(--bg-deep)] border border-[var(--glass-border)] rounded-2xl py-4 pl-6 pr-16 text-sm text-[var(--text-primary)] placeholder-[var(--text-tertiary)] focus:outline-none focus:border-amber-500/50 transition-colors"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="absolute right-2 w-10 h-10 rounded-xl bg-amber-500 text-stone-900 flex items-center justify-center hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
          >
            <Send size={16} />
          </button>
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {["Add 3 new SUVs", "BMW ka price 2000 badha do", "Kal ki bookings dikhao", "Honda City remove kar do"].map((suggestion, idx) => (
            <button 
              key={idx}
              onClick={() => setInput(suggestion)}
              className="whitespace-nowrap px-3 py-1.5 rounded-lg border border-[var(--glass-border)] bg-[var(--bg-deep)] text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest hover:border-amber-500/30 hover:text-amber-500 transition-colors"
            >
              "{suggestion}"
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
