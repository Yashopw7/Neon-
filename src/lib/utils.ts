import type { Timestamp } from 'firebase/firestore';
import type { ListingType, PropertyCategory } from '../types';

export function formatINR(price: number, listingType?: ListingType): string {
  if (!Number.isFinite(price) || price <= 0) return 'Price on Request';

  let formatted: string;
  if (price >= 10000000) {
    const cr = price / 10000000;
    formatted = `₹${Number(cr.toFixed(2))} Cr`;
  } else if (price >= 100000) {
    const lakh = price / 100000;
    formatted = `₹${Number(lakh.toFixed(2))} Lakh`;
  } else {
    formatted = `₹${Math.round(price).toLocaleString('en-IN')}`;
  }

  return listingType === 'rent' ? `${formatted} / mo` : formatted;
}

export function formatExactINR(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return '₹0';
  return `₹${Math.round(price).toLocaleString('en-IN')}`;
}

export function slugifySegment(value: string, maxLength = 24): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

export function generateRandomCode(length = 6): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const array = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(array);
  } else {
    for (let i = 0; i < length; i++) {
      array[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(array, (b) => chars[b % chars.length]).join('');
}

export function generatePropertySlug(
  city: string,
  title: string,
  bedrooms: number,
  category: PropertyCategory
): string {
  const cityPart = slugifySegment(city, 18) || 'property';
  const configPart =
    bedrooms > 0 && ['Apartment', 'Villa', 'Independent House', 'Penthouse'].includes(category)
      ? `${bedrooms}bhk`
      : slugifySegment(category, 14) || slugifySegment(title, 16) || 'listing';
  const code = generateRandomCode(6);
  const combined = `${cityPart}-${configPart}-${code}`.replace(/-+/g, '-');
  return combined.slice(0, 80);
}

export function sanitizeDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = sanitizeDigits(phone);
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

export function isValidPhoneNumber(phone: string): boolean {
  const digits = sanitizeDigits(phone);
  return digits.length >= 10 && digits.length <= 15;
}

export function buildWhatsAppUrl(params: {
  agentPhone: string;
  propertyTitle: string;
  propertySlug: string;
  location: string;
  priceFormatted: string;
  propertyUrl: string;
}): string | null {
  if (!isValidPhoneNumber(params.agentPhone)) return null;
  const digits = normalizeWhatsAppDigits(params.agentPhone);
  if (digits.length < 10 || digits.length > 15) return null;

  const lines = [
    `Hello, I am interested in this property on PropNexa:`,
    ``,
    `Property: ${params.propertyTitle}`,
    `Property ID: ${params.propertySlug}`,
    `Location: ${params.location}`,
    `Price: ${params.priceFormatted}`,
    `Link: ${params.propertyUrl}`,
    ``,
    `Please share more details and availability for a site visit.`,
  ];

  const encodedMessage = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${digits}?text=${encodedMessage}`;
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractYouTubeEmbedUrl(url: string): string | null {
  const safe = sanitizeExternalUrl(url);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    let videoId = '';
    if (parsed.hostname.includes('youtu.be')) {
      videoId = parsed.pathname.replace(/^\//, '').split('/')[0];
    } else if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
    }
    if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) return null;
    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return null;
  }
}

export function getOrCreateViewerSessionId(): string {
  const key = 'propnexa_viewer_session';
  try {
    const existing = sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) {
      return existing;
    }
    const created = `vs_${generateRandomCode(12)}`;
    sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `vs_${generateRandomCode(12)}`;
  }
}

export function formatTimestamp(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date();
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function getPublicPropertyUrl(slug: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/property/${slug}`;
  }
  return `/property/${slug}`;
}

export function truncateString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}
