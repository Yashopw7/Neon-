import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  generatePropertySlug,
  generateRandomCode,
  getOrCreateViewerSessionId,
  sanitizeExternalUrl,
  truncateString,
} from '../lib/utils';
import { deleteStorageAsset } from './storageService';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  FIELD_LIMITS,
  type AccountStatus,
  type AvailabilityStatus,
  type Inquiry,
  type InquiryChannel,
  type InquiryStatus,
  type PlanId,
  type Property,
  type PropertyFormInput,
  type PropertyReport,
  type PropertyView,
  type PublicAgent,
  type PublishStatus,
  type ReportReason,
  type ReportStatus,
  type SubscriptionPlanConfig,
  type SubscriptionRecord,
  type UserProfile,
} from '../types';

function makeDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${generateRandomCode(6)}`;
}

// ---------------------------------------------------------
// User Profile & Public Agent Card
// ---------------------------------------------------------

export async function ensureUserProfile(
  fbUser: FirebaseUser,
  extra?: {
    displayName?: string;
    phone?: string;
    agencyName?: string;
    city?: string;
  }
): Promise<UserProfile> {
  const userPath = `users/${fbUser.uid}`;
  try {
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const existing = snap.data() as UserProfile;
      // Ensure public agent contact card exists too
      const publicRef = doc(db, 'publicAgents', fbUser.uid);
      const publicSnap = await getDoc(publicRef);
      if (!publicSnap.exists()) {
        await setDoc(publicRef, {
          uid: existing.uid,
          displayName: existing.displayName,
          agencyName: existing.agencyName,
          city: existing.city,
          phone: existing.phone,
          whatsappNumber: existing.whatsappNumber,
          bio: existing.bio,
          licenseNumber: existing.licenseNumber,
          photoURL: existing.photoURL,
          status: existing.status,
          updatedAt: serverTimestamp(),
        });
      }
      return existing;
    }

    const isBootstrapAdmin =
      fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      fbUser.emailVerified === true;

    const rawName = (extra?.displayName || fbUser.displayName || fbUser.email?.split('@')[0] || 'PropNexa Agent').trim();
    const displayName = truncateString(rawName.length >= 2 ? rawName : 'PropNexa Agent', FIELD_LIMITS.displayNameMax);
    const email = truncateString(fbUser.email || 'agent@propnexa.local', FIELD_LIMITS.emailMax);
    const phone = truncateString(extra?.phone || '', FIELD_LIMITS.phoneMax);
    const agencyName = truncateString(extra?.agencyName || '', FIELD_LIMITS.agencyNameMax);
    const city = truncateString(extra?.city || '', FIELD_LIMITS.cityMax);
    const photoURL = truncateString(fbUser.photoURL || '', FIELD_LIMITS.urlMax);

    const newProfilePayload = {
      uid: fbUser.uid,
      displayName,
      email,
      phone,
      whatsappNumber: phone,
      agencyName,
      city,
      bio: '',
      licenseNumber: '',
      photoURL,
      role: isBootstrapAdmin ? 'admin' : 'agent',
      status: 'active' as AccountStatus,
      subscriptionPlan: 'starter' as PlanId,
      propertyLimit: 5,
      activePropertyCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const publicAgentPayload = {
      uid: fbUser.uid,
      displayName,
      agencyName,
      city,
      phone,
      whatsappNumber: phone,
      bio: '',
      licenseNumber: '',
      photoURL,
      status: 'active' as AccountStatus,
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newProfilePayload);
    batch.set(doc(db, 'publicAgents', fbUser.uid), publicAgentPayload);
    await batch.commit();

    const createdSnap = await getDoc(userRef);
    return createdSnap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateAgentProfile(
  uid: string,
  updates: {
    displayName: string;
    phone: string;
    whatsappNumber: string;
    agencyName: string;
    city: string;
    bio: string;
    licenseNumber: string;
    photoURL: string;
  }
): Promise<void> {
  const userPath = `users/${uid}`;
  const cleanName = truncateString(updates.displayName, FIELD_LIMITS.displayNameMax);
  if (cleanName.length < 2) {
    throw new Error('Full name must be at least 2 characters.');
  }

  const sharedFields = {
    displayName: cleanName,
    phone: truncateString(updates.phone, FIELD_LIMITS.phoneMax),
    whatsappNumber: truncateString(updates.whatsappNumber, FIELD_LIMITS.phoneMax),
    agencyName: truncateString(updates.agencyName, FIELD_LIMITS.agencyNameMax),
    city: truncateString(updates.city, FIELD_LIMITS.cityMax),
    bio: truncateString(updates.bio, FIELD_LIMITS.bioMax),
    licenseNumber: truncateString(updates.licenseNumber, FIELD_LIMITS.licenseMax),
    photoURL: truncateString(updates.photoURL, FIELD_LIMITS.urlMax),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), sharedFields);
    batch.update(doc(db, 'publicAgents', uid), sharedFields);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function getPublicAgent(agentId: string): Promise<PublicAgent | null> {
  const path = `publicAgents/${agentId}`;
  try {
    const snap = await getDoc(doc(db, 'publicAgents', agentId));
    return snap.exists() ? (snap.data() as PublicAgent) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsAdminDocument(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

// ---------------------------------------------------------
// Properties CRUD (Atomic Plan-Limit Enforced)
// ---------------------------------------------------------

function validateAndSanitizePropertyForm(input: PropertyFormInput) {
  const title = truncateString(input.title, FIELD_LIMITS.titleMax);
  const description = truncateString(input.description, FIELD_LIMITS.descriptionMax);
  const city = truncateString(input.city, FIELD_LIMITS.cityMax);
  const locality = truncateString(input.locality, FIELD_LIMITS.localityMax);
  const address = truncateString(input.address, FIELD_LIMITS.addressMax);
  const parking = truncateString(input.parking || 'None', FIELD_LIMITS.parkingMax);

  if (title.length < 3) throw new Error('Property title must be at least 3 characters.');
  if (description.length < 10) throw new Error('Property description must be at least 10 characters.');
  if (city.length < 2) throw new Error('City must be at least 2 characters.');
  if (locality.length < 2) throw new Error('Locality must be at least 2 characters.');
  if (address.length < 5) throw new Error('Address must be at least 5 characters.');
  if (!Number.isFinite(input.price) || input.price <= 0) throw new Error('Price must be greater than zero.');
  if (!Number.isFinite(input.carpetArea) || input.carpetArea <= 0) throw new Error('Carpet area must be greater than zero.');

  const builtUpArea = Number.isFinite(input.builtUpArea) && input.builtUpArea >= 0 ? Number(input.builtUpArea) : 0;
  const bedrooms = Math.min(20, Math.max(0, Math.round(Number(input.bedrooms) || 0)));
  const bathrooms = Math.min(20, Math.max(0, Math.round(Number(input.bathrooms) || 0)));
  const balcony = Math.min(10, Math.max(0, Math.round(Number(input.balcony) || 0)));
  const floor = Math.min(150, Math.max(-2, Math.round(Number(input.floor) || 0)));
  const totalFloors = Math.min(150, Math.max(1, Math.round(Number(input.totalFloors) || 1)));

  const amenities = Array.from(
    new Set(
      (input.amenities || [])
        .map((a) => truncateString(a, FIELD_LIMITS.amenityItemMax))
        .filter((a) => a.length > 0)
    )
  ).slice(0, FIELD_LIMITS.amenitiesMaxCount);

  const images = (input.images || [])
    .filter((img) => img && typeof img.url === 'string' && img.url.trim().length > 0)
    .slice(0, FIELD_LIMITS.imagesMaxCount)
    .map((img) => ({
      url: truncateString(img.url, FIELD_LIMITS.urlMax),
      storagePath: truncateString(img.storagePath || '', 400),
      name: truncateString(img.name || 'Property Photo', 120),
    }));

  const coverImageUrl = truncateString(
    input.coverImageUrl && images.some((i) => i.url === input.coverImageUrl)
      ? input.coverImageUrl
      : images[0]?.url || '',
    FIELD_LIMITS.urlMax
  );

  const videoUrl = truncateString(sanitizeExternalUrl(input.videoUrl || ''), FIELD_LIMITS.videoUrlMax);
  const youtubeUrl = truncateString(sanitizeExternalUrl(input.youtubeUrl || ''), FIELD_LIMITS.videoUrlMax);

  return {
    title,
    description,
    category: input.category,
    listingType: input.listingType,
    price: Number(input.price),
    city,
    locality,
    address,
    bedrooms,
    bathrooms,
    balcony,
    carpetArea: Number(input.carpetArea),
    builtUpArea,
    furnishing: input.furnishing,
    floor,
    totalFloors,
    parking,
    amenities,
    availabilityStatus: input.availabilityStatus,
    publishStatus: input.publishStatus,
    images,
    coverImageUrl,
    videoUrl,
    youtubeUrl,
  };
}

export async function createProperty(
  userProfile: UserProfile,
  input: PropertyFormInput
): Promise<Property> {
  if (userProfile.status !== 'active') {
    throw new Error('Your account is currently suspended. Contact platform support to restore listing access.');
  }

  const sanitized = validateAndSanitizePropertyForm(input);

  // Read fresh user count to avoid stale client counter before atomic batch write
  const userRef = doc(db, 'users', userProfile.uid);
  const freshUserSnap = await getDoc(userRef);
  const freshUser = freshUserSnap.exists() ? (freshUserSnap.data() as UserProfile) : userProfile;

  if (freshUser.role !== 'admin' && freshUser.activePropertyCount >= freshUser.propertyLimit) {
    throw new Error(
      `You have reached your ${freshUser.subscriptionPlan} plan limit (${freshUser.propertyLimit} properties). Request a plan upgrade or remove an older listing.`
    );
  }

  // Generate collision-resistant slug and verify uniqueness
  let slug = generatePropertySlug(sanitized.city, sanitized.title, sanitized.bedrooms, sanitized.category);
  for (let attempt = 0; attempt < 5; attempt++) {
    const existingSnap = await getDoc(doc(db, 'properties', slug));
    if (!existingSnap.exists()) break;
    slug = generatePropertySlug(sanitized.city, sanitized.title, sanitized.bedrooms, sanitized.category);
  }

  const propertyPath = `properties/${slug}`;
  try {
    const propertyPayload = {
      slug,
      ownerId: userProfile.uid,
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'properties', slug), propertyPayload);
    batch.update(userRef, {
      activePropertyCount: freshUser.activePropertyCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const created = await getDoc(doc(db, 'properties', slug));
    return created.data() as Property;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, propertyPath);
  }
}

export async function updateProperty(slug: string, input: PropertyFormInput): Promise<void> {
  const sanitized = validateAndSanitizePropertyForm(input);
  const propertyPath = `properties/${slug}`;
  try {
    await updateDoc(doc(db, 'properties', slug), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, propertyPath);
  }
}

export async function updatePropertyQuickStatus(
  slug: string,
  availabilityStatus: AvailabilityStatus,
  publishStatus: 'published' | 'draft'
): Promise<void> {
  const propertyPath = `properties/${slug}`;
  try {
    await updateDoc(doc(db, 'properties', slug), {
      availabilityStatus,
      publishStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, propertyPath);
  }
}

export async function deleteProperty(userProfile: UserProfile, property: Property): Promise<void> {
  const propertyPath = `properties/${property.slug}`;
  // Best-effort Storage image cleanup
  await Promise.allSettled((property.images || []).map((img) => deleteStorageAsset(img.storagePath)));

  try {
    const userRef = doc(db, 'users', property.ownerId);
    const freshUserSnap = await getDoc(userRef);
    const currentCount = freshUserSnap.exists()
      ? (freshUserSnap.data() as UserProfile).activePropertyCount
      : userProfile.activePropertyCount;

    const batch = writeBatch(db);
    batch.delete(doc(db, 'properties', property.slug));
    if (currentCount > 0) {
      batch.update(userRef, {
        activePropertyCount: currentCount - 1,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, propertyPath);
  }
}

export async function getPropertyBySlug(slug: string): Promise<Property | null> {
  if (!FIELD_LIMITS.idPattern.test(slug)) return null;
  const propertyPath = `properties/${slug}`;
  try {
    const snap = await getDoc(doc(db, 'properties', slug));
    return snap.exists() ? (snap.data() as Property) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, propertyPath);
  }
}

export async function listAgentProperties(uid: string): Promise<Property[]> {
  const path = 'properties';
  try {
    const q = query(collection(db, 'properties'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as Property);
    return items.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listPublishedProperties(maxResults = 12): Promise<Property[]> {
  const path = 'properties';
  try {
    const constraints: QueryConstraint[] = [
      where('publishStatus', '==', 'published'),
      limit(maxResults),
    ];
    const snap = await getDocs(query(collection(db, 'properties'), ...constraints));
    const items = snap.docs.map((d) => d.data() as Property);
    return items.sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------
// Inquiries & Property Views
// ---------------------------------------------------------

export async function createInquiry(params: {
  property: Property;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  message: string;
  channel: InquiryChannel;
}): Promise<string> {
  const id = makeDocId('inq');
  const path = `inquiries/${id}`;

  const customerName = truncateString(params.customerName, FIELD_LIMITS.displayNameMax);
  const customerPhone = truncateString(params.customerPhone, FIELD_LIMITS.phoneMax);
  const customerEmail = truncateString(params.customerEmail || '', FIELD_LIMITS.emailMax);
  const message = truncateString(params.message, FIELD_LIMITS.messageMax);

  if (customerName.length < 2) throw new Error('Please enter your name (at least 2 characters).');
  if (customerPhone.length < 7) throw new Error('Please enter a valid phone number.');
  if (message.length < 5) throw new Error('Please include a brief inquiry message.');

  try {
    await setDoc(doc(db, 'inquiries', id), {
      propertyId: params.property.slug,
      propertySlug: params.property.slug,
      propertyTitle: truncateString(params.property.title, FIELD_LIMITS.titleMax),
      agentId: params.property.ownerId,
      customerName,
      customerPhone,
      customerEmail,
      message,
      channel: params.channel,
      status: 'new' as InquiryStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAgentInquiries(uid: string): Promise<Inquiry[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, 'inquiries'), where('agentId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Inquiry, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryStatus(inquiryId: string, status: InquiryStatus): Promise<void> {
  const path = `inquiries/${inquiryId}`;
  try {
    await updateDoc(doc(db, 'inquiries', inquiryId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordPropertyView(property: Property): Promise<void> {
  if (property.publishStatus !== 'published') return;
  const sessionKey = `propnexa_viewed_${property.slug}`;
  try {
    if (sessionStorage.getItem(sessionKey)) return;
  } catch {
    // ignore storage errors
  }

  const id = makeDocId('view');
  const path = `propertyViews/${id}`;
  try {
    await setDoc(doc(db, 'propertyViews', id), {
      propertyId: property.slug,
      agentId: property.ownerId,
      viewerSessionId: getOrCreateViewerSessionId(),
      createdAt: serverTimestamp(),
    });
    try {
      sessionStorage.setItem(sessionKey, '1');
    } catch {
      // ignore
    }
  } catch {
    // Non-blocking analytics failure should not break public property viewing
  }
}

export async function listAgentPropertyViews(uid: string): Promise<PropertyView[]> {
  const path = 'propertyViews';
  try {
    const q = query(collection(db, 'propertyViews'), where('agentId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PropertyView, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------
// Subscriptions & Plans
// ---------------------------------------------------------

export async function listSubscriptionPlans(): Promise<SubscriptionPlanConfig[]> {
  try {
    const q = query(collection(db, 'subscriptionPlans'), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_SUBSCRIPTION_PLANS;
    }
    const order: Record<PlanId, number> = { starter: 0, professional: 1, business: 2 };
    const plans = snap.docs.map((d) => d.data() as SubscriptionPlanConfig);
    return plans.sort((a, b) => (order[a.planId] ?? 9) - (order[b.planId] ?? 9));
  } catch {
    return DEFAULT_SUBSCRIPTION_PLANS;
  }
}

export async function listUserSubscriptions(uid: string): Promise<SubscriptionRecord[]> {
  const path = 'subscriptions';
  try {
    const q = query(collection(db, 'subscriptions'), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function requestPlanUpgrade(
  userProfile: UserProfile,
  targetPlan: SubscriptionPlanConfig,
  notes: string
): Promise<string> {
  const id = makeDocId('sub');
  const path = `subscriptions/${id}`;
  try {
    await setDoc(doc(db, 'subscriptions', id), {
      userId: userProfile.uid,
      agentName: truncateString(userProfile.displayName, FIELD_LIMITS.displayNameMax),
      agentEmail: truncateString(userProfile.email, FIELD_LIMITS.emailMax),
      currentPlan: userProfile.subscriptionPlan,
      requestedPlan: targetPlan.planId,
      monthlyPriceInr: targetPlan.monthlyPriceInr,
      propertyLimit: targetPlan.propertyLimit,
      status: 'pending_payment',
      paymentStatus: 'not_configured',
      notes: truncateString(notes || 'Requested plan upgrade awaiting payment gateway or admin activation.', FIELD_LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelSubscriptionRequest(subscriptionId: string): Promise<void> {
  const path = `subscriptions/${subscriptionId}`;
  try {
    await updateDoc(doc(db, 'subscriptions', subscriptionId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------
// Public Reports
// ---------------------------------------------------------

export async function createPropertyReport(params: {
  property: Property;
  reporterName: string;
  reporterEmail: string;
  reason: ReportReason;
  details: string;
}): Promise<string> {
  const id = makeDocId('rep');
  const path = `reports/${id}`;

  const reporterName = truncateString(params.reporterName, FIELD_LIMITS.displayNameMax);
  const reporterEmail = truncateString(params.reporterEmail || '', FIELD_LIMITS.emailMax);
  const details = truncateString(params.details, FIELD_LIMITS.reportDetailsMax);

  if (reporterName.length < 2) throw new Error('Please provide your name.');
  if (details.length < 5) throw new Error('Please describe the issue (at least 5 characters).');

  try {
    await setDoc(doc(db, 'reports', id), {
      propertyId: params.property.slug,
      propertySlug: params.property.slug,
      propertyTitle: truncateString(params.property.title, FIELD_LIMITS.titleMax),
      agentId: params.property.ownerId,
      reporterName,
      reporterEmail,
      reason: params.reason,
      details,
      status: 'open' as ReportStatus,
      adminNote: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---------------------------------------------------------
// Admin Operations (Enforced by Firestore Rules isAdmin())
// ---------------------------------------------------------

export async function adminListAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminListAllProperties(): Promise<Property[]> {
  try {
    const snap = await getDocs(collection(db, 'properties'));
    return snap.docs
      .map((d) => d.data() as Property)
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'properties');
  }
}

export async function adminListAllReports(): Promise<PropertyReport[]> {
  try {
    const snap = await getDocs(collection(db, 'reports'));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PropertyReport, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function adminListAllSubscriptions(): Promise<SubscriptionRecord[]> {
  try {
    const snap = await getDocs(collection(db, 'subscriptions'));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SubscriptionRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
}

export async function adminListAllViews(): Promise<PropertyView[]> {
  try {
    const snap = await getDocs(collection(db, 'propertyViews'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PropertyView, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'propertyViews');
  }
}

export async function adminListAllInquiries(): Promise<Inquiry[]> {
  try {
    const snap = await getDocs(collection(db, 'inquiries'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Inquiry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'inquiries');
  }
}

export async function adminSetAgentStatus(uid: string, status: AccountStatus): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), { status, updatedAt: serverTimestamp() });
    const publicSnap = await getDoc(doc(db, 'publicAgents', uid));
    if (publicSnap.exists()) {
      batch.update(doc(db, 'publicAgents', uid), { status, updatedAt: serverTimestamp() });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminAssignAgentPlan(params: {
  uid: string;
  planId: PlanId;
  propertyLimit: number;
  subscriptionRecordId?: string;
}): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', params.uid), {
      subscriptionPlan: params.planId,
      propertyLimit: params.propertyLimit,
      updatedAt: serverTimestamp(),
    });
    if (params.subscriptionRecordId) {
      batch.update(doc(db, 'subscriptions', params.subscriptionRecordId), {
        status: 'active',
        paymentStatus: 'manual_approved',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}`);
  }
}

export async function adminSetPropertyPublishStatus(
  slug: string,
  publishStatus: PublishStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'properties', slug), {
      publishStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `properties/${slug}`);
  }
}

export async function adminUpdateReport(
  reportId: string,
  status: ReportStatus,
  adminNote: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      adminNote: truncateString(adminNote, FIELD_LIMITS.adminNoteMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminSaveSubscriptionPlan(plan: Omit<SubscriptionPlanConfig, 'updatedAt'>): Promise<void> {
  const path = `subscriptionPlans/${plan.planId}`;
  try {
    await setDoc(doc(db, 'subscriptionPlans', plan.planId), {
      planId: plan.planId,
      name: truncateString(plan.name, 60),
      monthlyPriceInr: Math.max(0, Math.round(plan.monthlyPriceInr)),
      propertyLimit: Math.max(1, Math.min(1000, Math.round(plan.propertyLimit))),
      tagline: truncateString(plan.tagline, 160),
      features: plan.features.map((f) => truncateString(f, 120)).filter(Boolean).slice(0, 12),
      active: Boolean(plan.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
