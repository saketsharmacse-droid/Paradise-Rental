
import React, { useState } from 'react';
import { 
  Shield, CreditCard, Upload, CheckCircle2, 
  ChevronRight, AlertCircle, FileText, User, ArrowLeft,
  MapPin, Phone, Mail, Home, Loader2, Info, Eye, Tag, Ticket, X
} from 'lucide-react';
import { Car as CarType, User as UserInterface, City } from '../types';
import { api } from '../services/api';

interface BookingProps {
  car: CarType;
  user: UserInterface;
  pickupCity: City;
  dynamicPrice: number | null;
  onConfirm: (bookingDetails: any) => void;
  onCancel: () => void;
}

const Booking: React.FC<BookingProps> = ({ car, user, pickupCity, dynamicPrice, onConfirm, onCancel }) => {
  const [step, setStep] = useState(1);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: user.name || '',
    phone: user.phone || '',
    email: user.email || '',
    address: user.address || '',
    emergencyContact: '',
  });

  const [files, setFiles] = useState<{
    dlFront?: string;
    dlBack?: string;
    aadhaarFront?: string;
    aadhaarBack?: string;
  }>({});

  const [loadingFiles, setLoadingFiles] = useState<Record<string, boolean>>({});

  const [agreements, setAgreements] = useState({
    correctInfo: false,
    originalDocs: false,
    securityDeposit: false,
    termsAccepted: false
  });

  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [couponError, setCouponError] = useState('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [userBookingCount, setUserBookingCount] = useState<number | null>(null);

  React.useEffect(() => {
    if (!user?.id) return;
    const fetchBookingCount = async () => {
      try {
        const bookings = await api.getUserBookings(user.id);
        setUserBookingCount(bookings.length);
      } catch (err) {
        console.error("Failed to fetch booking count:", err);
        setUserBookingCount(0);
      }
    };
    fetchBookingCount();
  }, [user?.id]);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    setCouponError('');
    try {
      const coupon = await api.validateCoupon(couponCode.toUpperCase());
      setAppliedCoupon(coupon);
      setCouponCode('');
    } catch (err: any) {
      setCouponError(err.message || 'Invalid coupon code');
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponError('');
  };

  const handleFileUpload = (type: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) {
        alert("File size exceeds 5MB limit.");
        return;
      }
      
      setLoadingFiles(prev => ({ ...prev, [type]: true }));
      const reader = new FileReader();
      reader.onload = (event) => {
        setFiles(prev => ({ ...prev, [type]: event.target?.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const basePrice = dynamicPrice !== null ? dynamicPrice : car.pricePerDay;
  
  // Calculate potential discounts
  let discountAmount = 0;
  let discountType = '';
  const durationDays = 1; // Default for now, can be expanded with date selection

  if (appliedCoupon) {
    if (appliedCoupon.discountType === 'PERCENTAGE') {
      discountAmount = (basePrice * appliedCoupon.discountValue) / 100;
    } else {
      discountAmount = appliedCoupon.discountValue;
    }
    discountType = `COUPON: ${appliedCoupon.code}`;
  } else if (userBookingCount === 0) {
    discountAmount = basePrice * 0.10;
    discountType = 'FIRST_TIME_USER';
  } else if (durationDays >= 7) {
    discountAmount = basePrice * 0.10;
    discountType = 'LONG_DURATION_7D';
  } else if (durationDays >= 3) {
    discountAmount = basePrice * 0.05;
    discountType = 'LONG_DURATION_3D';
  }

  const gst = (basePrice - discountAmount) * 0.18;
  const securityDeposit = car.securityDeposit;
  const total = (basePrice - discountAmount) + gst + securityDeposit;

  const isStep1Valid = formData.name && formData.phone.length === 10 && formData.email && formData.address && formData.emergencyContact;
  const isStep2Valid = files.dlFront && files.dlBack && files.aadhaarFront && files.aadhaarBack;
  const isStep3Valid = agreements.correctInfo && agreements.originalDocs && agreements.securityDeposit && agreements.termsAccepted;

  const handleFinalConfirm = async () => {
    if (!isStep3Valid || isSubmitting) return;
    setIsSubmitting(true);
    setShowConfirmation(false);
    try {
      await onConfirm({ 
        formData, 
        files, 
        total,
        couponCode: appliedCoupon?.code,
        originalAmount: basePrice,
        discountAmount,
        discountType
      });
    } catch (err) {
      console.error("Booking submission error:", err);
      setIsSubmitting(false);
    }
  };

  const toggleAgreement = (key: keyof typeof agreements) => {
    setAgreements(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="min-h-screen bg-transparent pt-32 md:pt-40 pb-32 px-4 md:px-6">
      {showConfirmation && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="neural-card p-10 rounded-3xl bg-[var(--glass-card-bg)] max-w-md w-full shadow-2xl space-y-8">
            <h3 className="text-2xl font-[900] text-[var(--text-primary)] uppercase tracking-tight">Confirm Booking</h3>
            <p className="text-[var(--text-secondary)] font-medium">Are you sure you want to finalize this booking? The total cost will be <span className="text-amber-500 font-bold">₹{total.toFixed(0)}</span>.</p>
            <div className="flex gap-4">
              <button onClick={() => setShowConfirmation(false)} className="flex-1 py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all">Cancel</button>
              <button onClick={handleFinalConfirm} className="flex-1 py-4 rounded-xl font-black text-xs uppercase tracking-widest bg-amber-500 text-stone-900 hover:bg-amber-400 transition-all shadow-lg">Confirm</button>
            </div>
          </div>
        </div>
      )}
      <div className="max-w-7xl mx-auto">
        <button 
          onClick={onCancel}
          className="flex items-center text-[var(--text-secondary)] font-bold hover:text-amber-400 transition-colors mb-8 md:mb-12 ml-2 p-2 rounded-lg hover:bg-[var(--surface-elevated)]"
        >
          <ArrowLeft className="mr-3" size={24} /> <span className="text-sm uppercase tracking-widest font-black">Back to Unit</span>
        </button>

        <div className="flex justify-between items-center mb-12 md:mb-16 max-w-4xl mx-auto neural-card p-5 md:p-8 rounded-[1.5rem] md:rounded-full overflow-hidden bg-[var(--surface-elevated)]">
          {[
            { n: 1, label: 'Identity' },
            { n: 2, label: 'Archives' },
            { n: 3, label: 'Authorize' }
          ].map((s) => (
            <div key={s.n} className="flex items-center">
              <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center font-bold border-2 transition-all ${step >= s.n ? 'bg-amber-500 text-stone-900 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.3)]' : 'bg-[var(--bg-deep)] text-[var(--text-secondary)] border-[var(--glass-border)]'}`}>
                {step > s.n ? <CheckCircle2 size={24} /> : <span className="text-sm md:text-base">{s.n}</span>}
              </div>
              <span className={`ml-3 md:ml-4 font-black text-[10px] md:text-xs uppercase tracking-widest ${step >= s.n ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{s.label}</span>
              {s.n < 3 && <div className={`w-8 md:w-24 h-0.5 mx-2 md:mx-4 ${step > s.n ? 'bg-amber-500' : 'bg-[var(--text-secondary)]/20'}`}></div>}
            </div>
          ))}
        </div>

        <div className="flex flex-col lg:flex-row gap-10 md:gap-14">
          <div className="flex-1 order-2 lg:order-1">
            {step === 1 && (
              <div className="space-y-10 animate-in fade-in duration-500">
                <div className="neural-card p-8 md:p-14 rounded-[2.5rem] md:rounded-[3.5rem] shadow-3xl bg-[var(--glass-card-bg)]">
                  <h3 className="text-2xl md:text-4xl font-[900] mb-10 md:mb-12 text-[var(--text-primary)] uppercase tracking-tight flex items-center">
                    <User className="mr-5 text-amber-500" size={36} /> Operator Profile
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
                    <div className="space-y-3">
                      <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Full Legal Name</label>
                      <input 
                        type="text" 
                        value={formData.name}
                        onChange={e => setFormData({...formData, name: e.target.value})}
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-3xl p-5 md:p-6 text-[var(--text-primary)] outline-none focus:border-amber-500 transition-all text-base font-bold shadow-sm"
                        placeholder="e.g. John Doe"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Mobile Hub</label>
                      <input 
                        type="tel" 
                        maxLength={10}
                        value={formData.phone}
                        onChange={e => setFormData({...formData, phone: e.target.value.replace(/\D/g, '')})}
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-3xl p-5 md:p-6 text-[var(--text-primary)] outline-none focus:border-amber-500 transition-all text-base font-bold shadow-sm"
                        placeholder="10 Digit Number"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">System Email</label>
                      <input 
                        type="email" 
                        value={formData.email}
                        onChange={e => setFormData({...formData, email: e.target.value})}
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-3xl p-5 md:p-6 text-[var(--text-primary)] outline-none focus:border-amber-500 transition-all text-base font-bold shadow-sm"
                        placeholder="your@email.com"
                      />
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Emergency Line</label>
                      <input 
                        type="tel" 
                        maxLength={10}
                        value={formData.emergencyContact}
                        onChange={e => setFormData({...formData, emergencyContact: e.target.value.replace(/\D/g, '')})}
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-3xl p-5 md:p-6 text-[var(--text-primary)] outline-none focus:border-amber-500 transition-all text-base font-bold shadow-sm"
                        placeholder="Alternate Contact"
                      />
                    </div>
                    <div className="md:col-span-2 space-y-3">
                      <label className="text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest ml-4">Residential Vector (Full Address)</label>
                      <textarea 
                        rows={4}
                        value={formData.address}
                        onChange={e => setFormData({...formData, address: e.target.value})}
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-3xl p-5 md:p-6 text-[var(--text-primary)] outline-none focus:border-amber-500 transition-all resize-none text-base font-bold shadow-sm"
                        placeholder="Enter your complete permanent address here..."
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button 
                    onClick={() => setStep(2)}
                    disabled={!isStep1Valid}
                    className="neural-button w-full md:w-auto px-16 py-7 !rounded-2xl md:!rounded-full font-black text-sm flex items-center justify-center shadow-2xl disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    NEXT PROTOCOL <ChevronRight className="ml-3" size={24} />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-10 animate-in fade-in duration-500">
                <div className="neural-card p-8 md:p-14 rounded-[2.5rem] md:rounded-[3.5rem] shadow-3xl bg-[var(--glass-card-bg)]">
                  <h3 className="text-2xl md:text-4xl font-[900] mb-10 md:mb-12 text-[var(--text-primary)] uppercase tracking-tight flex items-center">
                    <FileText className="mr-5 text-amber-500" size={36} /> Identity Archives
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
                    <div className="space-y-6">
                      <h4 className="text-xs font-black text-amber-500 uppercase tracking-[0.4em] flex items-center gap-2">Driving License <Info size={14}/></h4>
                      <div className="grid grid-cols-2 gap-5">
                        {[
                          { key: 'dlFront', label: 'FRONT SIDE' },
                          { key: 'dlBack', label: 'BACK SIDE' }
                        ].map(doc => (
                          <div key={doc.key} className="space-y-3">
                            <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest block ml-2">{doc.label}</label>
                            <div className="aspect-[4/3] bg-[var(--input-bg)] border-2 border-dashed border-[var(--input-border)] rounded-3xl relative overflow-hidden group hover:border-amber-500/50 transition-all cursor-pointer shadow-inner">
                              {files[doc.key as keyof typeof files] ? (
                                <div className="relative w-full h-full">
                                  <img 
                                    src={files[doc.key as keyof typeof files]} 
                                    className={`w-full h-full object-cover transition-opacity duration-300 ${loadingFiles[doc.key] ? 'opacity-0' : 'opacity-100'}`} 
                                    onLoad={() => setLoadingFiles(prev => ({ ...prev, [doc.key]: false }))}
                                  />
                                  {loadingFiles[doc.key] && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--surface-elevated)] animate-pulse">
                                      <Loader2 className="text-amber-500 animate-spin mb-2" size={24} />
                                      <span className="text-[8px] font-black text-[var(--text-secondary)] uppercase tracking-widest">PROCESSING...</span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                  <div className="w-12 h-12 rounded-2xl bg-[var(--surface-elevated)] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                    <CreditCard className="text-amber-500" size={24} />
                                  </div>
                                  <span className="text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest">UPLOAD {doc.label}</span>
                                  <Upload className="text-amber-500/40 mt-2" size={14} />
                                </div>
                              )}
                              <input 
                                type="file" 
                                accept="image/*"
                                onChange={e => handleFileUpload(doc.key, e)}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h4 className="text-xs font-black text-amber-500 uppercase tracking-[0.4em] flex items-center gap-2">Aadhaar Card <Info size={14}/></h4>
                      <div className="grid grid-cols-2 gap-5">
                        {[
                          { key: 'aadhaarFront', label: 'FRONT SIDE' },
                          { key: 'aadhaarBack', label: 'BACK SIDE' }
                        ].map(doc => (
                          <div key={doc.key} className="space-y-3">
                            <label className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest block ml-2">{doc.label}</label>
                            <div className="aspect-[4/3] bg-[var(--input-bg)] border-2 border-dashed border-[var(--input-border)] rounded-3xl relative overflow-hidden group hover:border-amber-500/50 transition-all cursor-pointer shadow-inner">
                              {files[doc.key as keyof typeof files] ? (
                                <div className="relative w-full h-full">
                                  <img 
                                    src={files[doc.key as keyof typeof files]} 
                                    className={`w-full h-full object-cover transition-opacity duration-300 ${loadingFiles[doc.key] ? 'opacity-0' : 'opacity-100'}`} 
                                    onLoad={() => setLoadingFiles(prev => ({ ...prev, [doc.key]: false }))}
                                  />
                                  {loadingFiles[doc.key] && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--surface-elevated)] animate-pulse">
                                      <Loader2 className="text-amber-500 animate-spin mb-2" size={24} />
                                      <span className="text-[8px] font-black text-[var(--text-secondary)] uppercase tracking-widest">PROCESSING...</span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                  <div className="w-12 h-12 rounded-2xl bg-[var(--surface-elevated)] flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                                    <User className="text-amber-500" size={24} />
                                  </div>
                                  <span className="text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-widest">UPLOAD {doc.label}</span>
                                  <Upload className="text-amber-500/40 mt-2" size={14} />
                                </div>
                              )}
                              <input 
                                type="file" 
                                accept="image/*"
                                onChange={e => handleFileUpload(doc.key, e)}
                                className="absolute inset-0 opacity-0 cursor-pointer"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-12 p-8 bg-amber-500/10 border border-amber-500/20 rounded-[2rem] flex items-start gap-6 shadow-sm">
                    <AlertCircle className="text-amber-500 shrink-0 mt-1" size={28} />
                    <p className="text-xs md:text-sm text-[var(--text-secondary)] leading-relaxed font-bold uppercase tracking-tight">
                      Important: You must bring the <strong className="text-amber-500">ORIGINAL HARDCOPIES</strong> of these documents for physical verification at the pickup hub.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col md:flex-row justify-between gap-6">
                  <button onClick={() => setStep(1)} className="font-black text-xs uppercase tracking-[0.3em] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all text-center px-10 py-4 hover:bg-[var(--surface-elevated)] rounded-2xl">PREVIOUS STEP</button>
                  <button 
                    onClick={() => setStep(3)}
                    disabled={!isStep2Valid}
                    className="neural-button w-full md:w-auto px-16 py-7 !rounded-2xl md:!rounded-full font-black text-sm flex items-center justify-center shadow-2xl disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    VETTING REQUEST <ChevronRight className="ml-3" size={24} />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-10 animate-in fade-in duration-500">
                <div className="neural-card p-8 md:p-14 rounded-[2.5rem] md:rounded-[3.5rem] shadow-3xl bg-[var(--glass-card-bg)]">
                  <h3 className="text-2xl md:text-4xl font-[900] mb-10 md:mb-12 text-[var(--text-primary)] uppercase tracking-tight flex items-center">
                    <Shield className="mr-5 text-amber-500" size={36} /> Deployment Vetting
                  </h3>
                  
                  <div className="p-8 bg-amber-500/10 rounded-[2rem] border border-amber-500/20 mb-12 flex items-start gap-6">
                    <Info className="text-amber-500 shrink-0 mt-1" size={28} />
                    <div className="space-y-3">
                       <p className="text-base font-black text-[var(--text-primary)] uppercase tracking-tight">Vetting Protocol Active</p>
                       <p className="text-xs text-[var(--text-secondary)] font-bold leading-relaxed uppercase tracking-widest">
                          Paradise requires manual document approval before authorizing payment. Once submitted, Command will review your archives within 30-60 minutes.
                       </p>
                    </div>
                  </div>

                  <div className="space-y-6 mb-12">
                    {[
                      { key: 'correctInfo', label: 'All identity data provided is correct' },
                      { key: 'originalDocs', label: 'I possess the original hardcopies for hub check' },
                      { key: 'securityDeposit', label: `Agree to refundable ₹${securityDeposit} deposit` },
                      { key: 'termsAccepted', label: 'Accept Paradise Operational Terms' }
                    ].map(item => (
                      <label 
                        key={item.key} 
                        className="flex items-center gap-5 cursor-pointer group select-none p-3 hover:bg-[var(--surface-elevated)] rounded-xl transition-colors"
                        onClick={() => toggleAgreement(item.key as any)}
                      >
                        <div 
                          className={`w-8 h-8 rounded-xl border-2 flex items-center justify-center transition-all flex-shrink-0 ${agreements[item.key as keyof typeof agreements] ? 'bg-amber-500 border-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.5)]' : 'border-[var(--glass-border)] bg-[var(--surface-elevated)] group-hover:border-amber-500/50'}`}
                        >
                          {agreements[item.key as keyof typeof agreements] && <CheckCircle2 size={20} className="text-stone-900" />}
                        </div>
                        <span className="text-xs md:text-sm font-black text-[var(--text-secondary)] uppercase tracking-widest group-hover:text-[var(--text-primary)] transition-colors leading-relaxed">
                          {item.label}
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {[
                      { icon: <Eye size={24} />, title: 'Manual Review', desc: 'IDENTITY_VETTING' },
                      { icon: <CreditCard size={24} />, title: 'Payment Lock', desc: 'UNLOCKS_POST_APPROVAL' }
                    ].map((feature, i) => (
                      <div key={i} className="bg-[var(--surface-elevated)] border border-[var(--glass-border)] p-6 rounded-3xl flex items-center gap-5">
                        <div className="text-amber-500 p-3 bg-amber-500/10 rounded-2xl">{feature.icon}</div>
                        <div>
                          <p className="text-[10px] font-black text-[var(--text-primary)] uppercase tracking-widest leading-none mb-2">{feature.title}</p>
                          <p className="text-[8px] font-black text-[var(--text-tertiary)] uppercase tracking-widest">{feature.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col md:flex-row justify-between items-center gap-8">
                  <button onClick={() => setStep(2)} className="font-black text-xs uppercase tracking-[0.3em] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all px-10 py-4 hover:bg-[var(--surface-elevated)] rounded-2xl">PREVIOUS STEP</button>
                  <button 
                    onClick={() => setShowConfirmation(true)}
                    disabled={!isStep3Valid || isSubmitting}
                    className="neural-button w-full md:w-auto px-16 py-7 !rounded-2xl md:!rounded-full font-black text-sm flex items-center justify-center shadow-[0_20px_60px_rgba(0,0,0,0.4)] disabled:opacity-30 relative overflow-hidden"
                  >
                    {isSubmitting ? (
                      <div className="flex items-center gap-3">
                        <Loader2 className="animate-spin" size={24} />
                        TRANSMITTING...
                      </div>
                    ) : (
                      <>REQUEST APPROVAL <ChevronRight className="ml-3" size={24} /></>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <aside className="lg:w-[450px] order-1 lg:order-2">
            <div className="neural-card rounded-[2.5rem] md:rounded-[3.5rem] overflow-hidden shadow-3xl sticky top-24 md:top-40 bg-[var(--glass-card-bg)]">
              <div className="p-10 border-b border-[var(--glass-border)]">
                <h4 className="text-xs font-black text-amber-500 uppercase tracking-[0.4em] mb-8">Mission Summary</h4>
                <div className="flex gap-6 items-center">
                  <div className="w-24 h-24 rounded-3xl overflow-hidden border border-[var(--glass-border)] flex-shrink-0 bg-[var(--surface-elevated)]">
                    <img src={car.image} alt={car.name} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h5 className="font-black text-2xl text-[var(--text-primary)] tracking-tighter leading-none mb-3 uppercase">{car.name}</h5>
                    <p className="text-[10px] md:text-xs font-black text-[var(--text-secondary)] uppercase tracking-widest">{car.type} • {pickupCity}</p>
                  </div>
                </div>
              </div>

              <div className="p-10 space-y-6">
                <div className="flex justify-between text-xs md:text-sm font-black uppercase tracking-widest items-center">
                  <span className="text-[var(--text-secondary)]">Base Unit Rate</span>
                  <span className="text-[var(--text-primary)] text-base">₹{basePrice}</span>
                </div>

                {/* Coupon Section */}
                <div className="space-y-4 py-4 border-y border-[var(--glass-border)]">
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <Ticket className="absolute left-4 top-1/2 -translate-y-1/2 text-amber-500/50" size={18} />
                      <input 
                        type="text" 
                        value={couponCode}
                        onChange={e => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="PROMO CODE"
                        className="w-full bg-[var(--input-bg)] border-2 border-[var(--input-border)] rounded-xl py-3 pl-12 pr-4 text-xs font-black uppercase tracking-widest outline-none focus:border-amber-500 transition-all"
                      />
                    </div>
                    <button 
                      onClick={handleApplyCoupon}
                      disabled={isValidatingCoupon || !couponCode.trim()}
                      className="px-6 py-3 bg-amber-500 text-stone-900 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-amber-400 disabled:opacity-50 transition-all"
                    >
                      {isValidatingCoupon ? <Loader2 className="animate-spin" size={16} /> : 'APPLY'}
                    </button>
                  </div>
                  
                  {couponError && (
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest flex items-center gap-2">
                      <AlertCircle size={12} /> {couponError}
                    </p>
                  )}

                  {appliedCoupon && (
                    <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl">
                      <div className="flex items-center gap-3">
                        <Tag className="text-emerald-500" size={18} />
                        <div>
                          <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{appliedCoupon.code} APPLIED</p>
                          <p className="text-[8px] font-bold text-emerald-500/70 uppercase tracking-widest">
                            {appliedCoupon.discountType === 'PERCENTAGE' ? `${appliedCoupon.discountValue}% OFF` : `₹${appliedCoupon.discountValue} OFF`}
                          </p>
                        </div>
                      </div>
                      <button onClick={removeCoupon} className="text-emerald-500 hover:text-emerald-400 p-1">
                        <X size={18} />
                      </button>
                    </div>
                  )}
                </div>

                {discountAmount > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs md:text-sm font-black uppercase tracking-widest items-center text-emerald-500">
                      <span>{discountType.includes('COUPON') ? 'Coupon Discount' : 'Automatic Discount'}</span>
                      <span className="text-base">-₹{discountAmount.toFixed(0)}</span>
                    </div>
                    {!discountType.includes('COUPON') && (
                      <p className="text-[8px] font-black text-emerald-500/60 uppercase tracking-widest text-right">
                        Applied: {discountType.replace(/_/g, ' ')}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex justify-between text-xs md:text-sm font-black uppercase tracking-widest items-center">
                  <span className="text-[var(--text-secondary)]">Service Tax (18%)</span>
                  <span className="text-[var(--text-primary)] text-base">₹{gst.toFixed(0)}</span>
                </div>
                <div className="flex justify-between text-xs md:text-sm font-black uppercase tracking-widest p-6 bg-amber-500/10 rounded-2xl border border-amber-500/20 items-center">
                  <span className="text-amber-500">Security Deposit</span>
                  <span className="text-amber-500 font-bold text-base">₹{securityDeposit}</span>
                </div>
                
                <div className="pt-8 border-t border-[var(--glass-border)] flex justify-between items-end">
                  <span className="font-black text-[var(--text-primary)] text-xs uppercase tracking-widest mb-1">TOTAL ESTIMATE</span>
                  <span className="text-4xl font-black text-[var(--text-primary)] tracking-tighter">₹{total.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Booking;
