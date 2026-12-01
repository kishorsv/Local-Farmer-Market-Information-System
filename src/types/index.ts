export type UserRole = 'farmer' | 'consumer' | 'admin';

export interface User {
  id: number;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  farm_name?: string;
  address: string;
  village: string;
  district: string;
  state: string;
  pincode: string;
  avatar_url?: string;
  is_active: number;
  created_at: string;
}

export type AvailabilityStatus = 'available' | 'limited' | 'unavailable' | 'draft';

export interface Crop {
  id: number;
  farmer_id: number;
  crop_name: string;
  category: string;
  description: string;
  image_path: string;
  price: number;
  price_unit: string;
  quantity: number;
  quantity_unit: string;
  harvest_date: string;
  quality: string;
  village: string;
  district: string;
  state: string;
  availability_status: AvailabilityStatus;
  created_at: string;
  updated_at: string;
  farmer_name?: string;
  farm_name?: string;
  farmer_phone?: string;
  farmer_email?: string;
  farmer_address?: string;
  farmer_village?: string;
  farmer_district?: string;
  farmer_state?: string;
  farmer_pincode?: string;
  farmer_avatar?: string;
}

export type EnquiryStatus = 'pending' | 'responded' | 'resolved' | 'declined';

export interface Enquiry {
  id: number;
  consumer_id: number;
  farmer_id: number;
  crop_id: number;
  requested_quantity: number;
  quantity_unit: string;
  message: string;
  farmer_reply: string;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
  crop_name?: string;
  price?: number;
  price_unit?: string;
  image_path?: string;
  category?: string;
  farmer_name?: string;
  farm_name?: string;
  farmer_phone?: string;
  farmer_email?: string;
  farmer_district?: string;
  farmer_state?: string;
  consumer_name?: string;
  consumer_phone?: string;
  consumer_email?: string;
  consumer_district?: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export interface FarmerSummary {
  id: number;
  full_name: string;
  farm_name: string;
  village: string;
  district: string;
  state: string;
  avatar_url: string;
  crop_count: number;
  created_at: string;
}

export interface PlatformStats {
  totalFarmers: number;
  activeCrops: number;
  districtsServed: number;
  totalEnquiries: number;
  categories: Array<{ category: string; count: number }>;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
