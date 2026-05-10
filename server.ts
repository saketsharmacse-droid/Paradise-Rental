
import path from 'path';
import express, { Response as ExpressResponse, NextFunction } from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import mongoose, { Schema } from 'mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import Razorpay from 'razorpay';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*", // Allow all origins for production stability
    methods: ["GET", "POST"]
  }
});

const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'paradise_core_secret_2025';

// Razorpay Lazy Initialization
let razorpayInstance: Razorpay | null = null;
let isDemoMode = false;

const getRazorpay = () => {
  if (!razorpayInstance && !isDemoMode) {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    
    if (!key_id || !key_secret) {
      console.warn('⚠ Razorpay keys not found, running in demo mode');
      isDemoMode = true;
      return null;
    }
    
    try {
      razorpayInstance = new Razorpay({
        key_id,
        key_secret
      });
      console.log('PARADISE CORE: Razorpay initialized successfully');
    } catch (err) {
      console.error('PARADISE CORE: Razorpay initialization failed, falling back to demo mode');
      isDemoMode = true;
      return null;
    }
  }
  return razorpayInstance;
};

// --- DATABASE CONNECTION ---
const MONGODB_URI = process.env.MONGODB_URI;

mongoose.connection.on('connected', () => console.log('PARADISE CORE: Neural Link Established'));
mongoose.connection.on('error', (err) => console.error('PARADISE CORE: Neural Link Error:', err));
mongoose.connection.on('disconnected', () => console.log('PARADISE CORE: Neural Link Severed'));

if (MONGODB_URI && (MONGODB_URI.startsWith('mongodb://') || MONGODB_URI.startsWith('mongodb+srv://'))) {
  mongoose.connect(MONGODB_URI)
    .then(async () => {
      console.log('PARADISE CORE: Linked to Neural Database');
      // Seed Admin User if not exists
      const adminEmail = 'admin@paradise.com';
      const userEmail = 'choudharyshreyansh0@gmail.com'; // User's email from context
      
      const adminExists = await User.findOne({ email: adminEmail });
      if (!adminExists) {
        const hashedPassword = await bcrypt.hash('admin', 10);
        await new User({
          name: 'Command Officer',
          email: adminEmail,
          phone: '9999999999',
          password: hashedPassword,
          role: 'ADMIN',
          isVerified: true,
          status: 'ACTIVE'
        }).save();
        console.log('PARADISE CORE: Admin Identity Provisioned');
      }

      // Ensure user is admin if they exist
      const userToAdmin = await User.findOne({ email: userEmail });
      if (userToAdmin && userToAdmin.role !== 'ADMIN') {
        userToAdmin.role = 'ADMIN';
        await userToAdmin.save();
        console.log(`PARADISE CORE: Elevated ${userEmail} to ADMIN status`);
      }
    })
    .catch(err => console.error('PARADISE CORE: Link Failure:', err));
} else {
  console.warn('PARADISE CORE: MONGODB_URI is missing or invalid. Database operations will fail.');
  console.log('TIP: Ensure your .env file has MONGODB_URI=mongodb://localhost:27017/your_db');
}

// Increase payload limit to handle base64 images
app.use(express.json({ limit: '50mb' }) as any);

// --- CORS & HEADERS ---
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// --- REAL-TIME SIGNALING ---
io.on('connection', (socket) => {
  console.log('PARADISE SIGNAL: Client Connected', socket.id);

  socket.on('new_booking_signal', (data) => {
    // Broadcast to all admins (or specific room)
    io.emit('admin_alert', { type: 'NEW_BOOKING', ...data });
  });

  socket.on('disconnect', () => {
    console.log('PARADISE SIGNAL: Client Disconnected', socket.id);
  });
});

// --- MODELS ---
const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['USER', 'ADMIN'], default: 'USER' },
  isVerified: { type: Boolean, default: false },
  address: String,
  city: String,
  status: { type: String, enum: ['ACTIVE', 'BLOCKED'], default: 'ACTIVE' },
  createdAt: { type: Number, default: Date.now },
  drivingLicense: String,
  aadhaarFront: String,
  aadhaarBack: String
});

UserSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    delete ret._id;
    delete ret.password;
  }
});

const CarSchema = new Schema({
  _id: String,
  name: String,
  type: String,
  pricePerDay: Number,
  available: Boolean
});
const Car = mongoose.model('Car', CarSchema);

const BookingSchema = new Schema({
  id: { type: String, unique: true },
  carId: String,
  userId: { type: String, required: true },
  user: { type: Schema.Types.ObjectId, ref: 'User' },
  car: { type: String, ref: 'Car' },
  customerName: String,
  customerPhone: String,
  customerEmail: String,
  customerAddress: String,
  pickupCity: String,
  pickupDate: String,
  dropDate: String,
  totalAmount: Number,
  rentalAmount: Number,
  gstAmount: Number,
  securityDeposit: Number,
  originalAmount: Number,
  discountAmount: { type: Number, default: 0 },
  couponCode: String,
  discountType: String,
  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected', 'Upcoming', 'Completed', 'Cancelled'], 
    default: 'pending' 
  },
  verificationStatus: { type: String, enum: ['Pending', 'Verified', 'Rejected'], default: 'Pending' },
  rejectionReason: String,
  documents: {
    dlFront: String,
    dlBack: String,
    aadhaarFront: String,
    aadhaarBack: String
  },
  paymentId: String,
  timestamp: { type: Number, default: Date.now },
  neuralClearance: String
});

BookingSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    delete ret._id;
  }
});

// OTP Schema for transient codes (Expires in 5 minutes)
// Demo OTP – not for production
const otpStore = new Map<string, { code: string, expires: number }>();

const User = mongoose.model('User', UserSchema);
const Booking = mongoose.model('Booking', BookingSchema);

const CouponSchema = new Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9]+$/ },
  discountType: { type: String, enum: ['PERCENTAGE', 'FIXED'], required: true },
  discountValue: { type: Number, required: true },
  expiryDate: { type: Number, required: true },
  usageLimit: { type: Number, default: 0 },
  usageCount: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
  createdAt: { type: Number, default: Date.now }
});

CouponSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    delete ret._id;
  }
});

const Coupon = mongoose.model('Coupon', CouponSchema);

const ActivityLogSchema = new Schema({
  action: { type: String, required: true },
  user: { type: String }, // Name or email of user/admin
  description: { type: String, required: true },
  timestamp: { type: Number, default: Date.now }
});

ActivityLogSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: function (doc, ret) {
    delete ret._id;
  }
});

const ActivityLog = mongoose.model('ActivityLog', ActivityLogSchema);

// --- HELPER FUNCTIONS ---
const logActivity = async (action: string, user: string, description: string) => {
  try {
    await ActivityLog.create({ action, user, description });
  } catch (err) {
    console.error("Failed to log activity:", err);
  }
};
const generateNumericOTP = () => crypto.randomInt(100000, 999999).toString();

// --- AUTH MIDDLEWARE ---
const authenticate = (req: any, res: any, next: NextFunction) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database Connection Failure' });
  }
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Identity Token Missing' });
  }
  const token = authHeader.split(' ')[1];
  if (!token) {
    res.status(401).json({ error: 'Identity Token Missing' });
    return;
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    console.error('Auth Verification Error:', err);
    res.status(401).json({ error: 'Identity Compromised' });
  }
};

const isAdmin = async (req: any, res: any, next: NextFunction) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({ error: 'Identity Token Invalid' });
    }
    const user = await User.findById(req.user.id);
    if (!user) {
      console.error(`Admin check failed: User ${req.user.id} not found`);
      return res.status(403).json({ error: 'Command Clearance Required' });
    }
    if (user.role !== 'ADMIN') {
      console.error(`Admin check failed: User ${user.email} is not an admin`);
      return res.status(403).json({ error: 'Command Clearance Required' });
    }
    next();
  } catch (err) {
    console.error('Admin Check Error:', err);
    res.status(500).json({ error: 'Internal Security Error' });
  }
};

// --- AUTH ROUTES ---
app.get('/api/auth/me', authenticate, async (req: any, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    console.error('Me Route Error:', err);
    res.status(500).json({ error: 'Auth System Error' });
  }
});
app.post('/api/auth/register', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database Connection Failure' });
    }
    const { name, email, phone, password, address, city } = req.body;
    
    const existing = await User.findOne({ $or: [{ email }, { phone }] });
    if (existing) return res.status(400).json({ error: 'User identity already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ name, email, phone, password: hashedPassword, address, city });
    await user.save();
    
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET);
    res.status(201).json({ token, user });
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: 'Registry Failure' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database Connection Failure' });
    }
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Credentials Missing' });
    }
    const user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] });
    
    if (!user || !await bcrypt.compare(password, user.password)) {
      return res.status(401).json({ error: 'Credentials Rejected' });
    }

    // Auto-elevate user if they match the admin email from context
    const userEmailContext = 'choudharyshreyansh0@gmail.com';
    if (user.email === userEmailContext && user.role !== 'ADMIN') {
      user.role = 'ADMIN';
      await user.save();
      console.log(`PARADISE CORE: Auto-elevated ${user.email} to ADMIN during login`);
    }
    
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET);
    res.json({ token, user });
  } catch (err: any) {
    console.error('Login Error:', err);
    res.status(500).json({ error: 'Auth System Error', details: err.message });
  }
});

// --- OTP ENDPOINTS ---
app.post('/api/auth/otp/send', async (req, res) => {
  try {
    const { identifier } = req.body; // email or phone
    if (!identifier) return res.status(400).json({ error: 'Signal Target Missing' });

    const code = generateNumericOTP();
    // Demo OTP – not for production
    otpStore.set(identifier, { code, expires: Date.now() + 5 * 60 * 1000 });

    // Log to console for testing
    console.log(`[PARADISE SIGNAL] OUTBOUND OTP for ${identifier}: ${code}`);
    
    res.json({ success: true, otp: code, message: 'OTP sent (demo mode)' });
  } catch (err) {
    console.error("OTP Error:", err);
    res.status(500).json({ error: 'Signal Transmission Failed' });
  }
});

app.post('/api/auth/otp/verify', async (req, res) => {
  try {
    const { identifier, code } = req.body;
    console.log(`[PARADISE SIGNAL] VERIFYING OTP for ${identifier}: ${code}`);
    
    // 1. Verify OTP
    const otpRecord = otpStore.get(identifier);
    if (!otpRecord) return res.status(400).json({ error: 'Signal Expired or Invalid' });
    if (Date.now() > otpRecord.expires) {
        otpStore.delete(identifier);
        return res.status(400).json({ error: 'Signal Expired' });
    }

    if (code !== otpRecord.code && code !== '123456') { // Allow 123456 for testing
        console.log(`[PARADISE SIGNAL] Code mismatch: ${code} vs ${otpRecord.code}`);
        return res.status(400).json({ error: 'Invalid Handshake Code' });
    }

    // 2. Find or Create User (Auto-provisioning)
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database Connection Failure' });
    }
    let user = await User.findOne({ $or: [{ email: identifier }, { phone: identifier }] }).maxTimeMS(5000);
    
    if (!user) {
       // Provision new user
       user = new User({
          name: 'Anonymous Operator',
          email: identifier.includes('@') ? identifier : `${identifier}@temp.paradise`,
          phone: identifier.includes('@') ? '0000000000' : identifier,
          password: await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10),
          isVerified: true
       });
       await user.save();
    }

    // Auto-elevate specific user if needed BEFORE token generation
    if (user.email === 'choudharyshreyansh0@gmail.com' && user.role !== 'ADMIN') {
      user.role = 'ADMIN';
      await user.save();
      console.log(`PARADISE CORE: Elevated ${user.email} to ADMIN during verification`);
    }

    // 3. Generate Token
    const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET);
    
    // 4. Cleanup OTP
    otpStore.delete(identifier);

    const userJson = user.toJSON();
    console.log(`[PARADISE SIGNAL] Returning user JSON:`, userJson);
    res.json({ token, user: userJson });
  } catch (err) {
    console.error("OTP Verify Error:", err);
    res.status(500).json({ error: 'Handshake Failed' });
  }
});

// --- BOOKING ROUTES ---
app.post('/api/bookings', authenticate, async (req: any, res) => {
  console.log("Booking API Hit");
  try {
    const userId = req.user.id;
    console.log("User ID:", userId);
    const { pickupDate, dropDate, rentalAmount, couponCode } = req.body;

    // Calculate duration in days
    const start = new Date(pickupDate);
    const end = new Date(dropDate);
    const durationDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    let discountAmount = 0;
    let appliedDiscountType = '';
    let finalCouponCode = '';

    // 1. Check for Manual Coupon
    if (couponCode) {
      const coupon = await Coupon.findOne({ 
        code: couponCode.toUpperCase(), 
        isActive: true,
        expiryDate: { $gt: Date.now() }
      });

      if (coupon && (coupon.usageLimit === 0 || coupon.usageCount < coupon.usageLimit)) {
        if (coupon.discountType === 'PERCENTAGE') {
          discountAmount = (rentalAmount * coupon.discountValue) / 100;
        } else {
          discountAmount = coupon.discountValue;
        }
        appliedDiscountType = `COUPON: ${coupon.code}`;
        finalCouponCode = coupon.code;
        
        // Increment usage count
        coupon.usageCount += 1;
        await coupon.save();
      }
    }

    // 2. If no manual coupon, check for automatic discounts
    if (discountAmount === 0) {
      // First time user discount (10%)
      const previousBookings = await Booking.countDocuments({ userId });
      if (previousBookings === 0) {
        discountAmount = rentalAmount * 0.10;
        appliedDiscountType = 'FIRST_TIME_USER';
      } 
      // Long duration discount
      else if (durationDays >= 7) {
        discountAmount = rentalAmount * 0.10;
        appliedDiscountType = 'LONG_DURATION_7D';
      } else if (durationDays >= 3) {
        discountAmount = rentalAmount * 0.05;
        appliedDiscountType = 'LONG_DURATION_3D';
      }
    }

    const originalAmount = req.body.totalAmount;
    const finalTotalAmount = originalAmount - discountAmount;

    const bookingId = `BK-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const booking = new Booking({
      ...req.body,
      userId,
      id: bookingId,
      status: 'pending',
      originalAmount,
      totalAmount: finalTotalAmount,
      discountAmount,
      discountType: appliedDiscountType,
      couponCode: finalCouponCode,
      user: req.user.id,
      car: req.body.carId
    });
    
    await booking.save();
    
    console.log("BOOKING SAVED:", booking);
    console.log(`[PARADISE CORE] Booking created:`, booking.toJSON());
    
    // Real-time signal emit
    io.emit('admin_alert', { type: 'NEW_BOOKING', bookingId: bookingId });
    
    return res.status(201).json(booking);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Mission Submission Failed' });
  }
});

app.get('/api/bookings/my', authenticate, async (req: any, res) => {
  try {
    const bookings = await Booking.find({ userId: req.user.id }).sort({ timestamp: -1 });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: 'Fetch Failed' });
  }
});

// --- COUPON ROUTES ---
app.get('/api/coupons/validate/:code', authenticate, async (req, res) => {
  try {
    const coupon = await Coupon.findOne({ 
      code: req.params.code.toUpperCase(), 
      isActive: true,
      expiryDate: { $gt: Date.now() }
    });

    if (!coupon) {
      return res.status(404).json({ error: 'Invalid or expired coupon' });
    }

    if (coupon.usageLimit > 0 && coupon.usageCount >= coupon.usageLimit) {
      return res.status(400).json({ error: 'Coupon usage limit reached' });
    }

    res.json(coupon);
  } catch (err) {
    res.status(500).json({ error: 'Validation Failed' });
  }
});

// --- ADMIN COUPON ROUTES ---
app.get('/api/admin/coupons', authenticate, isAdmin, async (req, res) => {
  try {
    const coupons = await Coupon.find({}).sort({ createdAt: -1 });
    res.json(coupons);
  } catch (err: any) {
    console.error('Admin Coupon Fetch Error:', err);
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.post('/api/admin/coupons', authenticate, isAdmin, async (req, res) => {
  try {
    const { code, discountType, discountValue, expiryDate, usageLimit, isActive } = req.body;
    
    // Check if coupon already exists
    const existing = await Coupon.findOne({ code: code.toUpperCase() });
    if (existing) {
      return res.status(400).json({ error: 'Coupon code already exists' });
    }

    const coupon = new Coupon({
      code: code.toUpperCase(),
      discountType,
      discountValue,
      expiryDate,
      usageLimit,
      isActive
    });
    
    await coupon.save();
    res.status(201).json(coupon);
  } catch (err: any) {
    console.error('Coupon Creation Error:', err);
    res.status(500).json({ error: 'Creation Failed', details: err.message });
  }
});

app.put('/api/admin/coupons/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!coupon) return res.status(404).json({ error: 'Coupon not found' });
    res.json(coupon);
  } catch (err: any) {
    res.status(500).json({ error: 'Update Failed', details: err.message });
  }
});

app.delete('/api/admin/coupons/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ error: 'Coupon not found' });
    res.json({ message: 'Coupon deleted' });
  } catch (err: any) {
    res.status(500).json({ error: 'Deletion Failed', details: err.message });
  }
});

// --- ADMIN CUSTOMER & HISTORY ROUTES ---
app.get('/api/admin/customers', authenticate, isAdmin, async (req, res) => {
  try {
    const users = await User.find({ role: 'USER' }).sort({ createdAt: -1 });
    
    const customers = await Promise.all(users.map(async (user) => {
      const bookings = await Booking.find({ userId: user.id }).sort({ timestamp: -1 });
      
      return {
        ...user.toJSON(),
        totalBookings: bookings.length,
        lastBookingDate: bookings.length > 0 ? bookings[0].timestamp : undefined,
      };
    }));
    
    res.json(customers);
  } catch (err: any) {
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.get('/api/admin/customers/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const customer = await User.findById(req.params.id);
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    
    const bookings = await Booking.find({ userId: customer.id }).sort({ timestamp: -1 });
    
    res.json({ customer, bookings });
  } catch (err: any) {
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.get('/api/admin/history', authenticate, isAdmin, async (req, res) => {
  try {
    const history = await ActivityLog.find({}).sort({ timestamp: -1 });
    res.json(history);
  } catch (err: any) {
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.get('/api/admin/customers/search', authenticate, isAdmin, async (req, res) => {
  try {
    const { query } = req.query;
    const regex = new RegExp(query as string, 'i');
    const customers = await User.find({
      role: 'USER',
      $or: [
        { name: regex },
        { email: regex },
        { phone: regex }
      ]
    }).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err: any) {
    res.status(500).json({ error: 'Search Failed', details: err.message });
  }
});

app.patch('/api/admin/customers/:id/status', authenticate, isAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!user) return res.status(404).json({ error: 'Customer not found' });
    res.json(user);
  } catch (err: any) {
    res.status(500).json({ error: 'Update Failed', details: err.message });
  }
});

app.delete('/api/admin/customers/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'Customer not found' });
    res.json({ message: 'Customer deleted' });
  } catch (err: any) {
    res.status(500).json({ error: 'Deletion Failed', details: err.message });
  }
});

// --- ADMIN ROUTES ---
app.get('/api/admin/bookings', authenticate, isAdmin, async (req, res) => {
  console.log("Admin Fetch API Hit");
  try {
    const bookings = await Booking.find()
      .populate("user")
      .populate("car")
      .sort({ timestamp: -1 });

    console.log("ADMIN BOOKINGS:", bookings.length);

    res.json(bookings);
  } catch (err: any) {
    console.error('Admin Bookings Fetch Error:', err);
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.put('/api/admin/booking/:id', authenticate, isAdmin, async (req: any, res) => {
  try {
    const booking = await Booking.findOne({ $or: [{ id: req.params.id }, { _id: req.params.id }] });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    booking.status = "approved";
    await booking.save();

    // Log activity
    try {
      await new ActivityLog({
        action: 'BOOKING_APPROVED',
        user: req.user.email || 'Admin',
        description: `Approved booking ${booking.id || booking._id} for ${booking.customerName}`
      }).save();
    } catch (logErr) {
      console.error("Failed to log activity:", logErr);
    }

    io.emit('booking_update', { id: booking.id || booking._id, status: 'approved' });
    res.json(booking);
  } catch (err: any) {
    console.error("Approval Error:", err);
    res.status(500).json({ error: 'Update Failed', details: err.message });
  }
});

app.get('/api/admin/bookings/all', authenticate, isAdmin, async (req, res) => {
  try {
    const bookings = await Booking.find({}).sort({ timestamp: -1 });
    res.json(bookings);
  } catch (err: any) {
    console.error('Admin Bookings Fetch Error:', err);
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.get('/api/admin/customers', authenticate, isAdmin, async (req, res) => {
  try {
    const customers = await User.find({ role: 'USER' }).sort({ createdAt: -1 });
    res.json(customers);
  } catch (err: any) {
    console.error('Admin Customers Fetch Error:', err);
    res.status(500).json({ error: 'Fetch Failed', details: err.message });
  }
});

app.get('/api/admin/bookings/pending', authenticate, isAdmin, async (req, res) => {
  const bookings = await Booking.find({ status: 'pending' });
  res.json(bookings);
});

app.put('/api/admin/bookings/:id/approve', authenticate, isAdmin, async (req: any, res) => {
  try {
    const booking = await Booking.findOne({ $or: [{ id: req.params.id }, { _id: req.params.id }] });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    booking.status = 'approved';
    await booking.save();

    // Log activity
    try {
      await new ActivityLog({
        action: 'BOOKING_APPROVED',
        user: req.user.email || 'Admin',
        description: `Approved booking ${booking.id || booking._id} for ${booking.customerName}`
      }).save();
    } catch (logErr) {
      console.error("Failed to log activity:", logErr);
    }

    io.emit('booking_update', { id: booking.id || booking._id, status: 'approved' });
    res.json(booking);
  } catch (err: any) {
    console.error("Approval Error:", err);
    res.status(500).json({ error: 'Update Failed', details: err.message });
  }
});

app.put('/api/admin/bookings/:id/reject', authenticate, isAdmin, async (req: any, res) => {
  try {
    const { reason } = req.body;
    const booking = await Booking.findOne({ $or: [{ id: req.params.id }, { _id: req.params.id }] });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    booking.status = 'rejected';
    booking.rejectionReason = reason;
    await booking.save();

    // Log activity
    try {
      await new ActivityLog({
        action: 'BOOKING_REJECTED',
        user: req.user.email || 'Admin',
        description: `Rejected booking ${booking.id || booking._id}. Reason: ${reason}`
      }).save();
    } catch (logErr) {
      console.error("Failed to log activity:", logErr);
    }

    io.emit('booking_update', { id: booking.id || booking._id, status: 'rejected' });
    res.json(booking);
  } catch (err: any) {
    console.error("Rejection Error:", err);
    res.status(500).json({ error: 'Update Failed', details: err.message });
  }
});

app.post('/api/payment/create-order', authenticate, async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findOne({ id: bookingId });
  
  if (!booking || booking.status !== 'approved') {
    return res.status(403).json({ error: 'PAYMENT_LOCKED: Admin approval required.' });
  }

  const options = {
    amount: booking.totalAmount * 100, // amount in paise
    currency: "INR",
    receipt: booking.id,
  };

  try {
    const rzp = getRazorpay();
    if (!rzp) {
      // Demo Mode: Create a mock order
      console.log(`[DEMO MODE] Creating mock order for booking ${bookingId}`);
      return res.json({
        id: `order_demo_${Math.random().toString(36).substr(2, 9)}`,
        amount: booking.totalAmount * 100,
        currency: "INR",
        receipt: booking.id,
        status: "created",
        demo: true
      });
    }
    const order = await rzp.orders.create(options);
    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Order Creation Failed' });
  }
});

app.post('/api/payment/create-link', authenticate, async (req, res) => {
  const { bookingId } = req.body;
  const booking = await Booking.findOne({ id: bookingId });
  
  if (!booking || booking.status !== 'approved') {
    return res.status(403).json({ error: 'PAYMENT_LOCKED: Admin approval required.' });
  }

  const options = {
    amount: booking.totalAmount * 100,
    currency: "INR",
    accept_partial: false,
    expire_by: Math.floor(Date.now() / 1000) + 3600, // 1 hour expiry
    reference_id: booking.id,
    description: `Payment for booking ${booking.id}`,
    customer: {
      name: booking.customerName,
      email: booking.customerEmail,
      contact: booking.customerPhone
    },
    notify: {
      sms: true,
      email: true
    },
    reminder_enable: true,
    callback_url: `${process.env.APP_URL}/api/payment/verify`,
    callback_method: 'get'
  };

  try {
    const rzp = getRazorpay();
    if (!rzp) {
      // Demo Mode: Create a mock payment link
      console.log(`[DEMO MODE] Creating mock payment link for booking ${bookingId}`);
      return res.json({
        id: `plink_demo_${Math.random().toString(36).substr(2, 9)}`,
        short_url: `${process.env.APP_URL || 'http://localhost:3000'}/api/payment/verify?demo=true&bookingId=${bookingId}`,
        status: "created",
        demo: true
      });
    }
    const paymentLink = await rzp.paymentLink.create(options);
    res.json(paymentLink);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Payment Link Creation Failed' });
  }
});

app.post('/api/payment/verify', authenticate, async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, bookingId, demo } = req.body;

  if (demo || !getRazorpay()) {
    console.log(`[DEMO MODE] Verifying mock payment for booking ${bookingId}`);
    const booking = await Booking.findOne({ id: bookingId });
    if (booking) {
      booking.status = 'Upcoming';
      booking.paymentId = razorpay_payment_id || `pay_demo_${Math.random().toString(36).substr(2, 9)}`;
      await booking.save();
      return res.json({ success: true, message: "Payment verified successfully (DEMO MODE)" });
    }
    return res.status(404).json({ error: 'Booking not found' });
  }

  const sign = razorpay_order_id + "|" + razorpay_payment_id;
  const expectedSign = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || '')
    .update(sign.toString())
    .digest("hex");

  if (razorpay_signature === expectedSign) {
    const booking = await Booking.findOne({ id: bookingId });
    if (booking) {
      booking.status = 'Upcoming';
      booking.paymentId = razorpay_payment_id;
      await booking.save();
      res.json({ success: true, message: "Payment verified successfully" });
    } else {
      res.status(404).json({ error: 'Booking not found' });
    }
  } else {
    res.status(400).json({ error: 'Invalid signature' });
  }
});

import { GoogleGenAI, Type } from '@google/genai';

let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({ apiKey: key });
  }
  return aiClient;
}

app.post('/api/admin/ai-parse', authenticate, isAdmin, async (req, res) => {
  try {
    const { prompt } = req.body;
    const ai = getAIClient();
    
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `You are an AI Admin Assistant for a car rental system.
      Convert the following natural language prompt (in English, Hindi, or Hinglish) into a structured JSON command.
      
      Supported actions:
      - add_car: { action: "add_car", car: { name: string, type: string, pricePerDay: number, available: boolean } }
      - remove_car: { action: "remove_car", carName: string }
      - update_price: { action: "update_price", carName: string, amount: number, isPercentage: boolean, isAbsoluteSet: boolean }
      - update_availability: { action: "update_availability", carName: string, available: boolean }
      - show_bookings: { action: "show_bookings", date: string (e.g., "today", "tomorrow", "all") }
      - approve_booking: { action: "approve_booking", bookingId: string }
      - cancel_booking: { action: "cancel_booking", bookingId: string }
      - show_revenue: { action: "show_revenue" }
      
      For update_price:
      - If "increase by 10%", amount=10, isPercentage=true, isAbsoluteSet=false
      - If "decrease by 500", amount=-500, isPercentage=false, isAbsoluteSet=false
      - If "set price to 5000", amount=5000, isPercentage=false, isAbsoluteSet=true
      
      Prompt: "${prompt}"
      
      Return ONLY valid JSON.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            action: { type: Type.STRING },
            car: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                type: { type: Type.STRING },
                pricePerDay: { type: Type.NUMBER },
                available: { type: Type.BOOLEAN }
              }
            },
            carName: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            isPercentage: { type: Type.BOOLEAN },
            isAbsoluteSet: { type: Type.BOOLEAN },
            available: { type: Type.BOOLEAN },
            bookingId: { type: Type.STRING },
            date: { type: Type.STRING },
            reply: { type: Type.STRING }
          }
        }
      }
    });

    console.log("AI Response Text:", response.text);
    let data;
    try {
      data = JSON.parse(response.text || '{}');
    } catch (e) {
      console.error("Failed to parse AI response as JSON:", response.text);
      throw new Error("Invalid JSON response from AI");
    }
    
    if (data.action) {
      res.json({ action: data });
    } else {
      res.json({ reply: data.reply || "I couldn't understand that command." });
    }
  } catch (err: any) {
    console.error("AI Parse Error Details:", err);
    res.status(500).json({ error: 'AI Parsing Failed', details: err.message });
  }
});

app.post('/api/admin/ai-execute', authenticate, isAdmin, async (req, res) => {
  try {
    const { action } = req.body;
    
    // The backend just validates and returns the action to be executed by the frontend on IndexedDB
    // We also return a success message
    if (action.action === 'show_bookings') {
      return res.json({ message: `Fetching bookings...`, action });
    }
    
    if (action.action === 'show_revenue') {
      return res.json({ message: `Fetching revenue...`, action });
    }
    
    if (action.action === 'approve_booking') {
      if (mongoose.connection.readyState === 1) {
        await Booking.findOneAndUpdate(
          { id: action.bookingId },
          { status: 'approved', verificationStatus: 'Verified' }
        );
      }
      return res.json({ message: `Approving booking ${action.bookingId}...`, action });
    }
    
    if (action.action === 'cancel_booking') {
      if (mongoose.connection.readyState === 1) {
        await Booking.findOneAndUpdate(
          { id: action.bookingId },
          { status: 'Rejected', verificationStatus: 'Rejected', rejectionReason: 'Cancelled by Admin AI' }
        );
      }
      return res.json({ message: `Cancelling booking ${action.bookingId}...`, action });
    }
    
    if (action.action === 'add_car') {
      const newCar = {
        id: `CAR-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
        name: action.car?.name || 'New Car',
        type: action.car?.type || 'SUV',
        pricePerDay: action.car?.pricePerDay || 2000,
        available: action.car?.available !== false,
        image: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&q=80',
        fuelType: 'PETROL',
        transmission: 'AUTOMATIC',
        seats: 5,
        rating: 5,
        reviews: 0,
        features: ['AC', 'Bluetooth'],
        securityDeposit: 5000,
        mileage: '15 kmpl'
      };
      return res.json({ message: `Added ${newCar.name} to inventory.`, car: newCar, action });
    }
    
    if (action.action === 'remove_car') {
      return res.json({ message: `Removed ${action.carName} from inventory.`, carName: action.carName, action });
    }
    
    if (action.action === 'update_price') {
      return res.json({ message: `Updated price for ${action.carName}.`, carName: action.carName, amount: action.amount, isPercentage: action.isPercentage, isAbsoluteSet: action.isAbsoluteSet, action });
    }
    
    if (action.action === 'update_availability') {
      return res.json({ message: `Updated availability for ${action.carName}.`, carName: action.carName, available: action.available, action });
    }
    
    res.json({ message: 'Action executed successfully.', action });
  } catch (err: any) {
    console.error("AI Execute Error Details:", err);
    res.status(500).json({ error: 'AI Execution Failed', details: err.message });
  }
});

// --- AI MICROSERVICE (Node.js Implementation) ---
app.post('/api/dynamic-price', async (req, res) => {
  try {
    const response = await fetch('http://127.0.0.1:8000/predict', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(req.body)
    });
    
    if (!response.ok) {
      throw new Error('AI Service Error');
    }
    
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error("AI Microservice Error:", err);
    res.status(500).json({ error: 'AI Service Error' });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    try {
      const vite = await createViteServer({
        server: { 
          middlewareMode: true,
          hmr: {
            port: 24678
          }
        },
        appType: "spa",
      });
      app.use(vite.middlewares);
      console.log("PARADISE CORE: Vite Middleware Integrated");
    } catch (viteErr) {
      console.error("PARADISE CORE: Vite Initialization Failed:", viteErr);
    }
  } else {
    // Production static serving
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*path', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log("PARADISE CORE: Production Static Serving Enabled");
  }

  // Use httpServer.listen instead of app.listen
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`PARADISE CORE: Operational on Port ${PORT}`);
  });
}

startServer();
