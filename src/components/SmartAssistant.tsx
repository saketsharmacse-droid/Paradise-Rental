import React, { useState } from 'react';
import { Bot, Send, X, Sparkles } from 'lucide-react';
import { askGemini } from '../services/geminiService';

export const SmartAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'bot', text: string }[]>([
    { role: 'bot', text: 'Hi! I am your Paradise Car Rental assistant. How can I help you today?' }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input;
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setInput('');
    setLoading(true);

    try {
      const response = await askGemini(`You are a helpful assistant for Paradise Car Rental. Answer the following: ${userMessage}`);
      setMessages(prev => [...prev, { role: 'bot', text: response || 'Sorry, I could not process that.' }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'bot', text: 'Sorry, something went wrong.' }]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-8 right-8 p-4 bg-amber-500 text-black rounded-full shadow-2xl hover:scale-110 transition-transform z-50"
      >
        <Bot size={28} />
      </button>
    );
  }

  return (
    <div className="fixed bottom-8 right-8 w-96 h-[500px] bg-[var(--glass-card-bg)] border border-[var(--glass-border)] rounded-3xl shadow-2xl z-50 flex flex-col backdrop-blur-xl">
      <div className="p-6 border-b border-[var(--glass-border)] flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Sparkles className="text-amber-500" />
          <h3 className="font-black text-[var(--text-primary)] uppercase tracking-widest">Assistant</h3>
        </div>
        <button onClick={() => setIsOpen(false)}><X size={20} className="text-[var(--text-secondary)]" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`p-4 rounded-2xl ${msg.role === 'user' ? 'bg-amber-500/20 text-[var(--text-primary)] ml-auto max-w-[80%]' : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] mr-auto max-w-[80%]'}`}>
            {msg.text}
          </div>
        ))}
        {loading && <div className="text-[var(--text-secondary)] text-sm">Thinking...</div>}
      </div>
      <div className="p-6 border-t border-[var(--glass-border)] flex gap-2">
        <input 
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          className="flex-1 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-amber-500"
          placeholder="Ask anything..."
        />
        <button onClick={handleSend} className="p-3 bg-amber-500 text-black rounded-xl"><Send size={20} /></button>
      </div>
    </div>
  );
};
