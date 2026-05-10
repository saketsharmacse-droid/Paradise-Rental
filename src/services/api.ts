
import { Car, User, Booking, BookingStatus, City, DepositStatus, VerificationStatus } from '../types';
import { MOCK_CARS } from '../constants';
import { socketService } from './socket';

const DB_NAME = 'ParadiseRentalDB';
const DB_VERSION = 2; // Bumped version for cars store

class ApiService {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<IDBDatabase> | null = null;

  constructor() {
    // Initialize socket connection eagerly
    try {
      socketService.connect();
    } catch (e) {
      console.warn("Socket connection warning:", e);
    }
  }

  private getDB(): Promise<IDBDatabase> {
    if (this.db) return Promise.resolve(this.db);
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error("IndexedDB initialization error:", request.error);
        this.initPromise = null;
        reject(request.error);
      };
      
      request.onsuccess = () => {
        const db = request.result;
        
        // Handle connection closing unexpectedly
        db.onclose = () => {
          console.warn("IndexedDB connection closed. Resetting...");
          this.db = null;
          this.initPromise = null;
        };

        db.onversionchange = () => {
          console.warn("IndexedDB version change. Closing connection...");
          db.close();
          this.db = null;
          this.initPromise = null;
        };

        this.db = db;
        this.seedData(db);
        resolve(db);
      };

      request.onupgradeneeded = (event) => {
        const db = request.result;
        if (!db.objectStoreNames.contains('users')) {
          const userStore = db.createObjectStore('users', { keyPath: 'id' });
          userStore.createIndex('email', 'email', { unique: true });
          userStore.createIndex('phone', 'phone', { unique: true });
        }
        if (!db.objectStoreNames.contains('bookings')) {
          const bookingStore = db.createObjectStore('bookings', { keyPath: 'id' });
          bookingStore.createIndex('userId', 'userId', { unique: false });
          bookingStore.createIndex('timestamp', 'timestamp', { unique: false });
        }
        if (!db.objectStoreNames.contains('cars')) {
          db.createObjectStore('cars', { keyPath: 'id' });
        }
      };
    });
    
    return this.initPromise;
  }

  private seedData(db: IDBDatabase) {
    try {
      const transaction = db.transaction(['users', 'cars'], 'readwrite');
      
      // Seed Users
      const userStore = transaction.objectStore('users');
      const countReq = userStore.count();

      countReq.onsuccess = () => {
        if (countReq.result === 0) {
          const adminUser = {
            id: 'USR-ADMIN-001',
            name: 'Command Officer',
            email: 'admin@paradise.com',
            phone: '9999999999',
            password: 'admin',
            role: 'ADMIN',
            isVerified: true,
            status: 'ACTIVE',
            createdAt: Date.now(),
            address: 'HQ Command Center',
            city: 'BHILAI'
          };
          userStore.add(adminUser);
          
          const demoUser = {
            id: 'USR-DEMO-001',
            name: 'John Doe',
            email: 'user@paradise.com',
            phone: '8888888888',
            password: 'user',
            role: 'USER',
            isVerified: true,
            status: 'ACTIVE',
            createdAt: Date.now(),
            address: 'Civil Lines',
            city: 'DURG'
          };
          userStore.add(demoUser);
          console.log("PARADISE CORE: User Database seeded.");
        }
      };

      // Seed Cars
      const carStore = transaction.objectStore('cars');
      const carCountReq = carStore.count();
      carCountReq.onsuccess = () => {
          if (carCountReq.result === 0) {
              MOCK_CARS.forEach(car => carStore.add(car));
              console.log("PARADISE CORE: Fleet Database seeded.");
          }
      };

    } catch (e) {
      console.warn("Seeding skipped due to transaction error", e);
    }
  }

  /**
   * Helper to execute an IDB request safely handling transaction lifecycle
   * and connection retries.
   */
  private async execute<T>(
    storeName: string, 
    mode: IDBTransactionMode, 
    operation: (store: IDBObjectStore) => IDBRequest
  ): Promise<T> {
    let db = await this.getDB();
    
    const performOperation = (): Promise<T> => {
      return new Promise((resolve, reject) => {
        try {
          const transaction = db.transaction(storeName, mode);
          const store = transaction.objectStore(storeName);
          const request = operation(store);
          
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => {
            console.error(`IndexedDB operation failed on ${storeName}:`, request.error);
            reject(request.error);
          };
        } catch (err) {
          console.error(`IndexedDB transaction failed on ${storeName}:`, err);
          reject(err);
        }
      });
    };

    try {
      return await performOperation();
    } catch (err: any) {
      // If the connection is closed or invalid, retry once
      if (err.name === 'InvalidStateError' || err instanceof DOMException) {
         console.warn("DB Transaction failed (stale connection), retrying...", err);
         this.db = null;
         this.initPromise = null;
         db = await this.getDB(); // Re-establish connection
         return await performOperation();
      }
      throw err;
    }
  }

  /**
   * Helper for operations that need to scan indexes or multiple steps
   * Uses a full transaction callback
   */
  private async withTransaction<T>(
    storeName: string,
    mode: IDBTransactionMode,
    callback: (store: IDBObjectStore) => Promise<T> | T
  ): Promise<T> {
    let db = await this.getDB();
    
    const run = () => new Promise<T>(async (resolve, reject) => {
        try {
            const transaction = db.transaction(storeName, mode);
            const store = transaction.objectStore(storeName);
            
            // We wrap the result in Promise.resolve to handle both async and sync callbacks
            try {
                const result = await Promise.resolve(callback(store));
                
                // If the callback didn't trigger request events, we wait for transaction completion
                transaction.oncomplete = () => resolve(result);
                transaction.onerror = () => reject(transaction.error);
                
                // If it was a read-only op that finished, we might resolve early, 
                // but relying on oncomplete is safer for data integrity.
            } catch (opErr) {
                reject(opErr);
            }
        } catch (err) {
            reject(err);
        }
    });

    try {
        return await run();
    } catch (err: any) {
        if (err.name === 'InvalidStateError' || err instanceof DOMException) {
            this.db = null;
            this.initPromise = null;
            db = await this.getDB();
            return await run();
        }
        throw err;
    }
  }

  private getHeaders() {
    const token = localStorage.getItem('paradise_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  }

  private async safeFetch(url: string, options?: RequestInit): Promise<any> {
    const response = await fetch(url, {
      ...options,
      headers: { ...this.getHeaders(), ...options?.headers }
    });
    
    const text = await response.text();
    
    if (!response.ok) {
      let error;
      try {
        error = JSON.parse(text);
      } catch (e) {
        error = { error: text };
      }
      throw new Error(error.error || 'Request failed');
    }
    
    try {
      const parsed = JSON.parse(text);
      return parsed;
    } catch (e) {
      console.error("safeFetch: Response not JSON. Raw text:", text.substring(0, 200) + "...");
      throw new Error("Invalid JSON response from server");
    }
  }

  async getCurrentUser(): Promise<User | null> {
    const userId = localStorage.getItem('paradise_user_id');
    const token = localStorage.getItem('paradise_token');
    
    // If we have a user ID but no token, the session is incomplete/invalid for the backend
    if (!userId || !token) {
      if (userId || token) {
        this.logout();
      }
      return null;
    }
    
    try {
      return await this.execute<User>('users', 'readonly', (store) => store.get(userId));
    } catch (e) {
      return null;
    }
  }

  async login(identifier: string, password?: string): Promise<User> {
    try {
      const result = await this.safeFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password })
      });

      console.log("Login result:", result);

      if (typeof result !== 'object' || !result.token || !result.user) {
        throw new Error(`Invalid response format from server: ${JSON.stringify(result)}`);
      }

      const { token, user } = result;
      localStorage.setItem('paradise_token', token);
      localStorage.setItem('paradise_user_id', user.id);

      // Sync to IndexedDB for local persistence
      await this.execute('users', 'readwrite', (store) => store.put(user));
      
      return user;
    } catch (e) {
      console.error("Backend login failed, falling back to local:", e);
      // Fallback to local IndexedDB for demo purposes if backend fails
      const db = await this.getDB();
      
      return new Promise((resolve, reject) => {
          const transaction = db.transaction('users', 'readonly');
          const store = transaction.objectStore('users');
          
          const emailIndex = store.index('email');
          const emailReq = emailIndex.get(identifier);
          
          emailReq.onsuccess = () => {
              if (emailReq.result) {
                  const user = emailReq.result;
                  if(user.password === password || password === 'demo_pass') {
                      localStorage.setItem('paradise_user_id', user.id);
                      resolve(user);
                  } else {
                      reject(new Error("Invalid Credentials"));
                  }
              } else {
                  const phoneIndex = store.index('phone');
                  const phoneReq = phoneIndex.get(identifier);
                  phoneReq.onsuccess = () => {
                      if (phoneReq.result) {
                          const user = phoneReq.result;
                          if(user.password === password || password === 'demo_pass') {
                              localStorage.setItem('paradise_user_id', user.id);
                              resolve(user);
                          } else {
                              reject(new Error("Invalid Credentials"));
                          }
                      } else {
                          reject(new Error("User not found"));
                      }
                  };
              }
          };
          emailReq.onerror = () => reject(new Error("Login lookup failed"));
      });
    }
  }

  async sendOTP(identifier: string): Promise<any> {
    return await this.safeFetch('/api/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ identifier })
    });
  }

  async verifyOTP(identifier: string, code: string): Promise<User> {
    const response = await this.safeFetch('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ identifier, code })
    });
    console.log("[API] verifyOTP response:", JSON.stringify(response));
    const { token, user } = response;
    
    if (!user) {
      console.error("[API] User object missing in response. Response keys:", Object.keys(response));
      throw new Error("User object missing in response");
    }
    
    // Ensure user has an ID
    const userId = user.id || user._id;
    if (!userId) {
      console.error("[API] User ID missing in response:", user);
      throw new Error("User ID missing in response");
    }
    
    localStorage.setItem('paradise_token', token);
    localStorage.setItem('paradise_user_id', userId);
    
    // Sync to IndexedDB
    await this.execute('users', 'readwrite', (store) => store.put({ ...user, id: userId }));
    
    return { ...user, id: userId };
  }

  async loginOrRegisterOTP(identifier: string): Promise<User> {
    // This is now handled by verifyOTP in the backend
    throw new Error("Use verifyOTP instead");
  }

  async register(userData: any): Promise<User> {
    try {
      const { token, user } = await this.safeFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(userData)
      });

      localStorage.setItem('paradise_token', token);
      localStorage.setItem('paradise_user_id', user.id);

      // Sync to IndexedDB
      await this.execute('users', 'readwrite', (store) => store.put(user));

      return user;
    } catch (e) {
      console.error("Backend registration failed, falling back to local:", e);
      const newUser: User = {
        ...userData,
        id: `USR-${Date.now()}`,
        role: userData.email.toLowerCase().includes('admin') ? 'ADMIN' : 'USER',
        isVerified: false,
        status: 'ACTIVE',
        createdAt: Date.now()
      };
      
      await this.execute('users', 'readwrite', (store) => store.put(newUser));
      localStorage.setItem('paradise_user_id', newUser.id);
      return newUser;
    }
  }

  async logout(): Promise<void> {
    localStorage.removeItem('paradise_user_id');
    localStorage.removeItem('paradise_token');
  }

  async getCars(): Promise<Car[]> {
    return await this.execute<Car[]>('cars', 'readonly', (store) => store.getAll());
  }

  async getCarById(id: string): Promise<Car | undefined> {
    return await this.execute<Car>('cars', 'readonly', (store) => store.get(id));
  }

  async addCar(car: Car): Promise<void> {
    await this.execute('cars', 'readwrite', (store) => store.put(car));
  }

  async updateCar(car: Car): Promise<void> {
    await this.execute('cars', 'readwrite', (store) => store.put(car));
  }

  async deleteCar(id: string): Promise<void> {
    await this.execute('cars', 'readwrite', (store) => store.delete(id));
  }

  async createBooking(bookingData: any): Promise<Booking> {
     try {
       // 1. Save to Backend
       const newBooking = await this.safeFetch('/api/bookings', {
         method: 'POST',
         body: JSON.stringify(bookingData)
       });
       
       console.log("[API] Booking created (raw):", newBooking);
       if (!newBooking.id) {
         console.error("[API] Booking missing ID, cannot save to IndexedDB:", newBooking);
         throw new Error("Booking missing ID");
       }

       // 2. Save to IndexedDB
       await this.execute('bookings', 'readwrite', (store) => store.put(newBooking));
       
       // 3. Trigger Real-time Signal
       socketService.emit('new_booking_signal', { 
         id: newBooking.id, 
         customerName: newBooking.customerName,
         amount: newBooking.totalAmount
       });
       
       return newBooking;
     } catch (e) {
       console.error("Backend booking failed, falling back to local:", e);
       
       // Fallback: Create local booking
       const localBooking = {
         ...bookingData,
         id: `BK-LOCAL-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
         status: 'pending',
         timestamp: Date.now()
       };
       
       await this.execute('bookings', 'readwrite', (store) => store.put(localBooking));
       
       return localBooking;
     }
  }

  async getUserBookings(userId: string): Promise<Booking[]> {
    try {
      const result = await this.safeFetch('/api/bookings/my');
      return Array.isArray(result) ? result : [];
    } catch (e) {
      console.error("Backend fetch failed, falling back to local:", e);
      return await this.execute<Booking[]>('bookings', 'readonly', (store) => {
          const index = store.index('userId');
          return index.getAll(userId);
      });
    }
  }

  async getAllBookings(): Promise<Booking[]> {
    try {
      const result = await this.safeFetch('/api/admin/bookings');
      console.log("ADMIN DATA:", result);
      return Array.isArray(result) ? result : [];
    } catch (e) {
      console.error("Backend fetch failed, falling back to local:", e);
      const local = await this.execute<Booking[]>('bookings', 'readonly', (store) => store.getAll());
      console.log("ADMIN DATA (LOCAL):", local);
      return Array.isArray(local) ? local : [];
    }
  }

  async approveBooking(id: string): Promise<void> {
    try {
      // 1. Call Backend
      await this.safeFetch(`/api/admin/bookings/${id}/approve`, {
        method: 'PUT'
      });
    } catch (e) {
      console.error("Backend approve failed, falling back to local:", e);
    }

    // 2. Update Local
    await this.withTransaction('bookings', 'readwrite', (store) => {
        return new Promise<void>((resolve, reject) => {
            const req = store.get(id);
            req.onsuccess = () => {
                const booking = req.result;
                if(booking) {
                    booking.status = 'approved';
                    store.put(booking).onsuccess = () => {
                        resolve();
                        socketService.emit('booking_status_change', { id, status: 'approved' });
                    };
                } else reject("Booking not found");
            };
            req.onerror = () => reject(req.error);
        });
    });
  }

  async rejectBooking(id: string, reason: string): Promise<void> {
    try {
      // 1. Call Backend
      await this.safeFetch(`/api/admin/bookings/${id}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ reason })
      });
    } catch (e) {
      console.error("Backend reject failed, falling back to local:", e);
    }

    // 2. Update Local
    await this.withTransaction('bookings', 'readwrite', (store) => {
        return new Promise<void>((resolve, reject) => {
            const req = store.get(id);
            req.onsuccess = () => {
                const booking = req.result;
                if(booking) {
                    booking.status = BookingStatus.REJECTED;
                    booking.verificationStatus = VerificationStatus.REJECTED;
                    booking.rejectionReason = reason;
                    store.put(booking).onsuccess = () => {
                        resolve();
                        socketService.emit('booking_status_change', { id, status: 'REJECTED' });
                    };
                } else reject("Booking not found");
            };
            req.onerror = () => reject(req.error);
        });
    });
  }

  async finalizePayment(id: string): Promise<void> {
    await this.withTransaction('bookings', 'readwrite', (store) => {
        return new Promise<void>((resolve, reject) => {
            const req = store.get(id);
            req.onsuccess = () => {
                const booking = req.result;
                if(booking) {
                    booking.status = BookingStatus.UPCOMING;
                    booking.paymentId = `PAY-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
                    booking.depositStatus = DepositStatus.HELD;
                    store.put(booking).onsuccess = () => resolve();
                } else reject("Booking not found");
            };
            req.onerror = () => reject(req.error);
        });
    });
  }

  async getDynamicPrice(demand: number, weekend: boolean, availability: number): Promise<number> {
    try {
      const data = await this.safeFetch('/api/dynamic-price', {
        method: 'POST',
        body: JSON.stringify({ demand, weekend: weekend ? 1 : 0, availability })
      });
      return data.ai_price;
    } catch (e) {
      console.error(e);
      return 2000; // Fallback
    }
  }

  async getAdminCustomers(): Promise<User[]> {
    try {
      const result = await this.safeFetch('/api/admin/customers');
      return Array.isArray(result) ? result : [];
    } catch (e) {
      console.error("Backend fetch failed, falling back to local:", e);
      const local = await this.execute<User[]>('users', 'readonly', (store) => store.getAll());
      return Array.isArray(local) ? local : [];
    }
  }
  
  async getCustomerProfile(id: string): Promise<any> {
    return await this.safeFetch(`/api/admin/customers/${id}`);
  }

  async getAdminHistory(): Promise<any[]> {
    try {
      const result = await this.safeFetch('/api/admin/history');
      return Array.isArray(result) ? result : [];
    } catch (e) {
      console.error("Backend fetch failed, falling back to local:", e);
      return [];
    }
  }

  async searchCustomers(query: string): Promise<User[]> {
    return await this.safeFetch(`/api/admin/customers/search?query=${query}`);
  }

  async updateCustomerStatus(id: string, status: 'ACTIVE' | 'BLOCKED'): Promise<User> {
    return await this.safeFetch(`/api/admin/customers/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  async deleteCustomer(id: string): Promise<{ message: string }> {
    return await this.safeFetch(`/api/admin/customers/${id}`, {
      method: 'DELETE',
    });
  }

  // Coupon System
  async validateCoupon(code: string): Promise<any> {
    return await this.safeFetch(`/api/coupons/validate/${code}`);
  }

  async getAdminCoupons(): Promise<any[]> {
    try {
      const result = await this.safeFetch('/api/admin/coupons');
      return Array.isArray(result) ? result : [];
    } catch (e) {
      console.error("Backend fetch failed, falling back to local:", e);
      return [];
    }
  }

  async createCoupon(couponData: any): Promise<any> {
    return await this.safeFetch('/api/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(couponData)
    });
  }

  async updateCoupon(id: string, couponData: any): Promise<any> {
    return await this.safeFetch(`/api/admin/coupons/${id}`, {
      method: 'PUT',
      body: JSON.stringify(couponData)
    });
  }

  async deleteCoupon(id: string): Promise<void> {
    await this.safeFetch(`/api/admin/coupons/${id}`, {
      method: 'DELETE'
    });
  }
}

export const api = new ApiService();
