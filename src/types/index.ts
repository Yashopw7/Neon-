import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'agent' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type PlanId = 'starter' | 'professional' | 'business';

export type PropertyCategory =
  | 'Apartment'
  | 'Villa'
  | 'Independent House'
  | 'Plot'
  | 'Commercial Office'
  | 'Retail Shop'
  | 'Penthouse'
  | 'Studio';

export type ListingType = 'sale' | 'rent';
export type FurnishingType = 'Unfurnished' | 'Semi-Furnished' | 'Fully Furnished';
export type AvailabilityStatus = 'available' | 'sold' | 'rented';
export type PublishStatus = 'published' | 'draft' | 'removed';
export type InquiryChannel = 'form' | 'whatsapp';
export type InquiryStatus = 'new' | 'contacted' | 'closed';
export type SubscriptionStatus = 'pending_payment' | 'active' | 'cancelled';
export type PaymentStatus = 'not_configured' | 'manual_approved';
export type ReportReason =
  | 'fake_listing'
  | 'inappropriate_content'
  | 'wrong_price'
  | 'duplicate'
  | 'spam'
  | 'other';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  whatsappNumber: string;
  agencyName: string;
  city: string;
  bio: string;
  licenseNumber: string;
  photoURL: string;
  role: UserRole;
  status: AccountStatus;
  subscriptionPlan: PlanId;
  propertyLimit: number;
  activePropertyCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PublicAgent {
  uid: string;
  displayName: string;
  agencyName: string;
  city: string;
  phone: string;
  whatsappNumber: string;
  bio: string;
  licenseNumber: string;
  photoURL: string;
  status: AccountStatus;
  updatedAt?: Timestamp | null;
}

export interface PropertyImage {
  url: string;
  storagePath: string;
  name: string;
}

export interface Property {
  slug: string;
  ownerId: string;
  title: string;
  description: string;
  category: PropertyCategory;
  listingType: ListingType;
  price: number;
  city: string;
  locality: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  balcony: number;
  carpetArea: number;
  builtUpArea: number;
  furnishing: FurnishingType;
  floor: number;
  totalFloors: number;
  parking: string;
  amenities: string[];
  availabilityStatus: AvailabilityStatus;
  publishStatus: PublishStatus;
  images: PropertyImage[];
  coverImageUrl: string;
  videoUrl: string;
  youtubeUrl: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Inquiry {
  id: string;
  propertyId: string;
  propertySlug: string;
  propertyTitle: string;
  agentId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  message: string;
  channel: InquiryChannel;
  status: InquiryStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PropertyView {
  id: string;
  propertyId: string;
  agentId: string;
  viewerSessionId: string;
  createdAt?: Timestamp | null;
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  agentName: string;
  agentEmail: string;
  currentPlan: PlanId;
  requestedPlan: PlanId;
  monthlyPriceInr: number;
  propertyLimit: number;
  status: SubscriptionStatus;
  paymentStatus: PaymentStatus;
  notes: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SubscriptionPlanConfig {
  planId: PlanId;
  name: string;
  monthlyPriceInr: number;
  propertyLimit: number;
  tagline: string;
  features: string[];
  active: boolean;
  updatedAt?: Timestamp | null;
}

export interface PropertyReport {
  id: string;
  propertyId: string;
  propertySlug: string;
  propertyTitle: string;
  agentId: string;
  reporterName: string;
  reporterEmail: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  adminNote: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PropertyFormInput {
  title: string;
  description: string;
  category: PropertyCategory;
  listingType: ListingType;
  price: number;
  city: string;
  locality: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  balcony: number;
  carpetArea: number;
  builtUpArea: number;
  furnishing: FurnishingType;
  floor: number;
  totalFloors: number;
  parking: string;
  amenities: string[];
  availabilityStatus: AvailabilityStatus;
  publishStatus: 'published' | 'draft';
  images: PropertyImage[];
  coverImageUrl: string;
  videoUrl: string;
  youtubeUrl: string;
}

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  displayNameMax: 80,
  emailMax: 160,
  phoneMax: 20,
  agencyNameMax: 100,
  cityMax: 80,
  localityMax: 100,
  addressMax: 240,
  bioMax: 600,
  licenseMax: 60,
  titleMax: 140,
  descriptionMax: 4000,
  parkingMax: 60,
  amenitiesMaxCount: 25,
  amenityItemMax: 60,
  imagesMaxCount: 15,
  urlMax: 1000,
  videoUrlMax: 500,
  messageMax: 1200,
  notesMax: 400,
  reportDetailsMax: 1000,
  adminNoteMax: 500,
  maxImageBytes: 5 * 1024 * 1024,
} as const;

export const PROPERTY_CATEGORIES: PropertyCategory[] = [
  'Apartment',
  'Villa',
  'Independent House',
  'Penthouse',
  'Studio',
  'Plot',
  'Commercial Office',
  'Retail Shop',
];

export const FURNISHING_OPTIONS: FurnishingType[] = [
  'Unfurnished',
  'Semi-Furnished',
  'Fully Furnished',
];

export const PARKING_OPTIONS: string[] = [
  'None',
  '1 Open',
  '1 Covered',
  '2 Covered',
  '3+ Covered',
  'Visitor + Reserved',
];

export const AMENITY_OPTIONS: string[] = [
  '24x7 Security',
  'Power Backup',
  'Lift / Elevator',
  'Gymnasium',
  'Swimming Pool',
  'Clubhouse',
  'Children Play Area',
  'Landscaped Garden',
  'CCTV Surveillance',
  'Intercom',
  'Rainwater Harvesting',
  'Fire Safety',
  'EV Charging',
  'Piped Gas',
  'Jogging Track',
  'Indoor Games',
  'High-Speed Internet',
  'Vastu Compliant',
];

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlanConfig[] = [
  {
    planId: 'starter',
    name: 'Starter',
    monthlyPriceInr: 299,
    propertyLimit: 5,
    tagline: 'For independent advisors launching branded property links',
    features: [
      'Up to 5 active property listings',
      'Collision-resistant public listing links',
      'Direct WhatsApp inquiry handoff',
      'Photo gallery & cover selection',
      'Live view and inquiry tracking',
    ],
    active: true,
  },
  {
    planId: 'professional',
    name: 'Professional',
    monthlyPriceInr: 599,
    propertyLimit: 25,
    tagline: 'For active brokers closing inventory across multiple localities',
    features: [
      'Up to 25 active property listings',
      'Up to 15 HD photos + video & YouTube tour per listing',
      'Priority public agent contact card',
      'Full inquiry pipeline management',
      'Detailed property performance analytics',
    ],
    active: true,
  },
  {
    planId: 'business',
    name: 'Business',
    monthlyPriceInr: 999,
    propertyLimit: 100,
    tagline: 'For boutique agencies and high-volume mandates',
    features: [
      'Up to 100 active property listings',
      'Agency profile branding & RERA license display',
      'Unlimited public buyer page views',
      'Complete lead status tracking & export',
      'Dedicated plan capacity scaling',
    ],
    active: true,
  },
];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake_listing: 'Fake or misleading listing',
  inappropriate_content: 'Inappropriate photos or text',
  wrong_price: 'Significantly inaccurate pricing',
  duplicate: 'Duplicate property listing',
  spam: 'Spam or unrelated promotion',
  other: 'Other policy violation',
};
