import { shouldKeepWorkspaceRevision } from './workspace-revision.mjs';
import {
  AdminStats,
  AppNotification,
  ApprovalSettings,
  Booking,
  BookingStatus,
  Car,
  FilterState,
  Role,
  User,
} from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface CarWithAvailability extends Car {
  isAvailableForDates?: boolean;
  availabilityReason?: string;
}

class ApiClient {
  private token: string | null = null;
  private workspaceState: string | null = null;
  private workspaceRevision = '';
  private accountState: string | null = null;
  private accountRevision = '';

  constructor() {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('velocity_token');
      this.workspaceState = localStorage.getItem('vd_workspace_state');
      this.workspaceRevision = localStorage.getItem('vd_workspace_updated_at') || '';
      this.accountState = localStorage.getItem('vd_account_state');
      this.accountRevision = localStorage.getItem('vd_account_updated_at') || '';
    }
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('velocity_token', token);
      } else {
        localStorage.removeItem('velocity_token');
      }
    }
  }

  private setWorkspaceState(value: string | null, revision?: string) {
    this.workspaceState = value;
    this.workspaceRevision = value ? revision || '' : '';
    if (typeof window === 'undefined') return;
    if (value) {
      localStorage.setItem('vd_workspace_state', value);
      if (this.workspaceRevision) {
        localStorage.setItem('vd_workspace_updated_at', this.workspaceRevision);
      } else {
        localStorage.removeItem('vd_workspace_updated_at');
      }
    } else {
      localStorage.removeItem('vd_workspace_state');
      localStorage.removeItem('vd_workspace_updated_at');
    }
  }

  private setAccountState(value: string | null, revision?: string) {
    this.accountState = value;
    this.accountRevision = value ? revision || '' : '';
    if (typeof window === 'undefined') return;
    if (value) {
      localStorage.setItem('vd_account_state', value);
      if (this.accountRevision) {
        localStorage.setItem('vd_account_updated_at', this.accountRevision);
      } else {
        localStorage.removeItem('vd_account_updated_at');
      }
    } else {
      localStorage.removeItem('vd_account_state');
      localStorage.removeItem('vd_account_updated_at');
    }
  }

  private storedAccountRevision(): string {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vd_account_updated_at') || '';
    }
    return this.accountRevision;
  }

  private storedRevision(): string {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('vd_workspace_updated_at') || '';
    }
    return this.workspaceRevision;
  }

  getToken(): string | null {
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('velocity_token');
      this.workspaceState = localStorage.getItem('vd_workspace_state');
      this.workspaceRevision = localStorage.getItem('vd_workspace_updated_at') || '';
      this.accountState = localStorage.getItem('vd_account_state');
      this.accountRevision = localStorage.getItem('vd_account_updated_at') || '';
    }
    return this.token;
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (this.workspaceState) {
      headers['x-vd-workspace'] = this.workspaceState;
    }
    if (this.accountState) {
      headers['x-vd-account'] = this.accountState;
    }
    return headers;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${API_BASE}${path}`, {
      ...init,
      cache: 'no-store',
      credentials: 'include',
      headers: {
        ...this.getHeaders(),
        ...(init?.headers || {}),
      },
    });
    const data = (await res.json()) as T & {
      workspaceState?: string;
      workspaceUpdatedAt?: string;
      accountState?: string;
      accountUpdatedAt?: string;
    };
    if (
      path !== '/auth/logout' &&
      data &&
      typeof data === 'object' &&
      typeof data.workspaceState === 'string'
    ) {
      const incoming = typeof data.workspaceUpdatedAt === 'string' ? data.workspaceUpdatedAt : '';
      if (shouldKeepWorkspaceRevision(this.storedRevision(), incoming)) {
        this.setWorkspaceState(data.workspaceState, incoming);
      }
    }
    if (
      data &&
      typeof data === 'object' &&
      typeof data.accountState === 'string'
    ) {
      const incoming = typeof data.accountUpdatedAt === 'string' ? data.accountUpdatedAt : '';
      if (shouldKeepWorkspaceRevision(this.storedAccountRevision(), incoming)) {
        this.setAccountState(data.accountState, incoming);
      }
    }
    return data;
  }

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    preferredLocation?: string;
  }): Promise<{ success: boolean; token?: string; user?: User; message?: string }> {
    const data = await this.request<{
      success: boolean;
      token?: string;
      user?: User;
      message?: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (data.success && data.token) {
      this.setToken(data.token);
      this.setWorkspaceState(null);
    }
    return data;
  }

  async login(
    email: string,
    password: string
  ): Promise<{ success: boolean; token?: string; user?: User; message?: string }> {
    const data = await this.request<{
      success: boolean;
      token?: string;
      user?: User;
      message?: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.success && data.token) {
      this.setToken(data.token);
      this.setWorkspaceState(null);
    }
    return data;
  }

  async demoLogin(
    role: Role
  ): Promise<{ success: boolean; token?: string; user?: User; message?: string }> {
    this.setToken(null);
    this.setWorkspaceState(null);
    const data = await this.request<{
      success: boolean;
      token?: string;
      user?: User;
      message?: string;
    }>('/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
    if (data.success && data.token) {
      this.setToken(data.token);
    }
    return data;
  }

  async logout(): Promise<void> {
    this.setToken(null);
    this.setWorkspaceState(null);
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } catch {
      // The bearer is already gone. The server still clears the session cookie.
    }
  }

  async getMe(): Promise<{ success: boolean; user: User | null }> {
    return this.request<{ success: boolean; user: User | null }>('/auth/me');
  }

  async updateProfile(payload: {
    name?: string;
    phone?: string;
    driverLicenseNumber?: string;
    driverLicenseState?: string;
    preferredLocation?: string;
    currentPassword?: string;
    newPassword?: string;
  }): Promise<{ success: boolean; user?: User; token?: string; message?: string }> {
    const data = await this.request<{
      success: boolean;
      user?: User;
      token?: string;
      message?: string;
    }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (data.success && data.token) {
      this.setToken(data.token);
    }
    return data;
  }

  async requestPasswordReset(email: string): Promise<{
    success: boolean;
    isSimulatedEmail?: boolean;
    message?: string;
    simulatedOutbox?: {
      recipient: string;
      resetCode: string;
      expiresInMinutes: number;
    } | null;
  }> {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  }

  async confirmPasswordReset(payload: {
    email: string;
    resetCode: string;
    newPassword: string;
  }): Promise<{ success: boolean; message?: string }> {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getCars(
    filters?: Partial<FilterState> & { onlyAvailable?: boolean }
  ): Promise<{ success: boolean; data: CarWithAvailability[]; count: number }> {
    const params = new URLSearchParams();
    if (filters?.category && filters.category !== 'All')
      params.append('category', filters.category);
    if (filters?.searchQuery) params.append('search', filters.searchQuery);
    if (filters?.location && filters.location !== 'All')
      params.append('location', filters.location);
    if (filters?.startDate && filters?.endDate) {
      params.append('startDate', filters.startDate);
      params.append('endDate', filters.endDate);
    }
    if (filters?.onlyAvailable) params.append('onlyAvailable', 'true');
    if (filters?.maxPrice) params.append('maxPrice', String(filters.maxPrice));
    if (filters?.transmission && filters.transmission !== 'ALL')
      params.append('transmission', filters.transmission);
    if (filters?.fuelType && filters.fuelType !== 'ALL')
      params.append('fuelType', filters.fuelType);
    if (filters?.seats) params.append('seats', String(filters.seats));
    if (filters?.sortBy) params.append('sortBy', filters.sortBy);

    return this.request<{ success: boolean; data: CarWithAvailability[]; count: number }>(
      `/cars?${params.toString()}`
    );
  }

  async checkAvailability(
    carId: string,
    startDate: string,
    endDate: string,
    excludeBookingId?: string
  ): Promise<{
    success: boolean;
    isAvailable: boolean;
    reason?: string;
    totalDays?: number;
    requiresApproval?: boolean;
  }> {
    const params = new URLSearchParams({ startDate, endDate });
    if (excludeBookingId) params.append('excludeBookingId', excludeBookingId);
    return this.request(`/cars/${carId}/availability?${params.toString()}`);
  }

  async createCar(
    carData: Partial<Car>
  ): Promise<{ success: boolean; data?: Car; message?: string }> {
    return this.request('/cars', {
      method: 'POST',
      body: JSON.stringify(carData),
    });
  }

  async updateCar(
    carId: string,
    updates: Partial<Car>
  ): Promise<{ success: boolean; data?: Car; message?: string }> {
    return this.request(`/cars/${carId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async deleteCar(
    carId: string
  ): Promise<{ success: boolean; message?: string }> {
    return this.request(`/cars/${carId}`, {
      method: 'DELETE',
    });
  }

  async createBooking(payload: {
    carId: string;
    startDate: string;
    endDate: string;
    pickupLocation: string;
    dropoffLocation?: string;
    deliveryType: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
    deliveryAddress?: string;
    insuranceTier: 'Basic' | 'Standard' | 'Premium';
    extras: string[];
    cardLast4?: string;
    idempotencyKey?: string;
  }): Promise<{ success: boolean; data?: Booking; message?: string }> {
    return this.request('/bookings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMyBookings(): Promise<{ success: boolean; data: Booking[] }> {
    return this.request('/bookings/my');
  }

  async cancelBooking(
    bookingId: string,
    reason?: string
  ): Promise<{ success: boolean; data?: Booking; message?: string }> {
    return this.request(`/bookings/${bookingId}/cancel`, {
      method: 'PATCH',
      body: JSON.stringify({ reason }),
    });
  }

  async getAdminOverview(): Promise<{
    success: boolean;
    environment?: 'LIVE' | 'DEMO';
    isQuickAccess?: boolean;
    stats?: AdminStats;
    cars?: Car[];
    bookings?: Booking[];
    approvalSettings?: ApprovalSettings;
    message?: string;
  }> {
    return this.request('/admin/overview');
  }

  async updateBookingStatus(
    bookingId: string,
    status: BookingStatus,
    reason?: string
  ): Promise<{ success: boolean; data?: Booking; message?: string }> {
    return this.request(`/bookings/${bookingId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
  }

  async modifyBooking(
    bookingId: string,
    updates: {
      startDate?: string;
      endDate?: string;
      pickupLocation?: string;
      dropoffLocation?: string;
      insuranceTier?: 'Basic' | 'Standard' | 'Premium';
      deliveryType?: 'HUB_PICKUP' | 'CONCIERGE_DELIVERY';
      deliveryAddress?: string;
      extras?: string[];
      adminNotes?: string;
      modificationReason?: string;
    }
  ): Promise<{ success: boolean; data?: Booking; message?: string }> {
    return this.request(`/bookings/${bookingId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  async updateApprovalSettings(
    settings: Partial<ApprovalSettings>
  ): Promise<{ success: boolean; data?: ApprovalSettings; message?: string }> {
    return this.request('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(settings),
    });
  }

  async resetWorkspace(): Promise<{ success: boolean; message?: string }> {
    return this.request('/demo/reset', { method: 'POST' });
  }

  async getNotifications(): Promise<{
    success: boolean;
    unreadCount: number;
    data: AppNotification[];
  }> {
    return this.request('/notifications');
  }

  async markNotificationsRead(id?: string): Promise<{ success: boolean }> {
    return this.request('/notifications', {
      method: 'PATCH',
      body: JSON.stringify(id ? { id } : {}),
    });
  }
}

export const api = new ApiClient();
