import React, { useState, useEffect } from 'react';
import { Loader2, CreditCard, QrCode, CheckCircle2, AlertCircle, Link as LinkIcon } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface PaymentPageProps {
  bookingId: string;
  amount: number;
  onSuccess: () => void;
  onFailure: () => void;
  onClose: () => void;
}

const PaymentPage: React.FC<PaymentPageProps> = ({ bookingId, amount, onSuccess, onFailure, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentLink, setPaymentLink] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
    return () => {
      document.body.removeChild(script);
    };
  }, []);

  const handlePayment = async (isUPI: boolean = false) => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const response = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ bookingId })
      });

      const order = await response.json();
      if (!response.ok) throw new Error(order.error || 'Failed to create order');

      if (order.demo) {
        // Demo Mode: Skip Razorpay checkout and verify directly
        console.log('[DEMO MODE] Bypassing Razorpay checkout');
        const verifyRes = await fetch('/api/payment/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            bookingId,
            demo: true,
            razorpay_payment_id: `pay_demo_${Math.random().toString(36).substr(2, 9)}`
          })
        });
        if (verifyRes.ok) {
          setSuccess(true);
          setLoading(false);
          return;
        } else {
          throw new Error('Demo payment verification failed');
        }
      }

      const razorpayKey = process.env.RAZORPAY_KEY_ID;
      if (!razorpayKey) {
        throw new Error('Razorpay Key ID is missing. Please configure it in your environment.');
      }

      const options: any = {
        key: razorpayKey,
        amount: order.amount,
        currency: order.currency,
        name: 'Paradise Car Rental',
        description: `Booking Payment for ${bookingId}`,
        order_id: order.id,
        handler: async (response: any) => {
          try {
            const verifyRes = await fetch('/api/payment/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
              },
              body: JSON.stringify({
                ...response,
                bookingId
              })
            });
            if (verifyRes.ok) {
              setSuccess(true);
              setLoading(false);
            } else {
              throw new Error('Payment verification failed');
            }
          } catch (err) {
            setError('Payment verification failed');
            setLoading(false);
            onFailure();
          }
        },
        prefill: {
          name: 'Customer',
          email: 'customer@example.com',
          contact: '9999999999'
        },
        theme: {
          color: '#f59e0b'
        }
      };

      if (isUPI) {
        options.config = {
          display: {
            blocks: {
              upi: {
                name: 'UPI',
                instruments: [
                  { method: 'upi' }
                ]
              }
            },
            hide: [
              { method: 'card' },
              { method: 'netbanking' },
              { method: 'wallet' }
            ]
          }
        };
      }

      const razor = new (window as any).Razorpay(options);
      razor.open();
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleGenerateLink = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/payment/create-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ bookingId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create payment link');
      setPaymentLink(data.short_url);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-xl p-4">
      <div className="glass-card p-10 rounded-3xl border border-[var(--glass-border)] bg-[var(--glass-card-bg)] max-w-md w-full shadow-2xl space-y-8">
        <h3 className="text-2xl font-[900] text-[var(--text-primary)] uppercase tracking-tight">Complete Payment</h3>
        <p className="text-[var(--text-secondary)] font-medium">Total Amount: <span className="text-amber-500 font-bold text-xl">₹{amount}</span></p>
        
        {success ? (
          <div className="space-y-6 text-center py-10">
            <div className="flex justify-center text-emerald-500">
              <CheckCircle2 size={64} />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-primary)]">Payment Successful!</h3>
            <p className="text-[var(--text-secondary)]">Your booking has been confirmed.</p>
            <button 
              onClick={onSuccess}
              className="w-full py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-emerald-500 text-white hover:bg-emerald-400 transition-all"
            >
              Continue to Dashboard
            </button>
          </div>
        ) : error ? (
          <div className="space-y-6 text-center py-10">
            <div className="flex justify-center text-red-500">
              <AlertCircle size={64} />
            </div>
            <h3 className="text-2xl font-black text-[var(--text-primary)]">Payment Failed</h3>
            <p className="text-[var(--text-secondary)]">{error}</p>
            <button 
              onClick={() => { setError(null); setPaymentLink(null); }}
              className="w-full py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-stone-800 text-white hover:bg-stone-700 transition-all"
            >
              Try Again
            </button>
            <button 
              onClick={onClose}
              className="w-full py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all"
            >
              Cancel
            </button>
          </div>
        ) : paymentLink ? (
          <div className="space-y-6 text-center">
            <div className="bg-white p-4 rounded-xl inline-block">
              <QRCodeSVG value={paymentLink} size={200} />
            </div>
            <p className="text-xs text-[var(--text-secondary)] font-bold uppercase tracking-widest break-all">
              Scan QR or use link: <a href={paymentLink} target="_blank" className="text-amber-500">{paymentLink}</a>
            </p>
            <button 
              onClick={() => setPaymentLink(null)}
              className="w-full py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all"
            >
              Back to Payment Options
            </button>
            <button 
              onClick={onClose}
              className="w-full py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-stone-800 text-white hover:bg-stone-700 transition-all"
            >
              Back
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button 
              onClick={() => handlePayment(false)}
              disabled={loading}
              className="w-full py-5 rounded-xl font-black text-xs uppercase tracking-widest bg-amber-500 text-stone-900 hover:bg-amber-400 transition-all shadow-lg flex items-center justify-center gap-3"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <><CreditCard size={20} /> Pay Now (Checkout)</>}
            </button>
            <button 
              onClick={() => handlePayment(true)}
              disabled={loading}
              className="w-full py-5 rounded-xl font-black text-xs uppercase tracking-widest bg-emerald-500 text-white hover:bg-emerald-400 transition-all shadow-lg flex items-center justify-center gap-3"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <><QrCode size={20} /> Pay via UPI</>}
            </button>
            <button 
              onClick={handleGenerateLink}
              disabled={loading}
              className="w-full py-5 rounded-xl font-black text-xs uppercase tracking-widest bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-all flex items-center justify-center gap-3"
            >
              {loading ? <Loader2 className="animate-spin" size={20} /> : <><LinkIcon size={20} /> Generate Payment Link</>}
            </button>
            <button 
              onClick={onClose}
              className="w-full py-5 rounded-xl font-black text-xs uppercase tracking-widest bg-stone-800 text-white hover:bg-stone-700 transition-all"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentPage;
