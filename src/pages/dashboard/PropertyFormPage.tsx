import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ImagePlus,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createProperty,
  getPropertyBySlug,
  updateProperty,
} from '../../services/firestoreService';
import {
  deleteStorageAsset,
  uploadPropertyImage,
  validateImageFile,
} from '../../services/storageService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { generateRandomCode, sanitizeExternalUrl } from '../../lib/utils';
import {
  AMENITY_OPTIONS,
  FIELD_LIMITS,
  FURNISHING_OPTIONS,
  PARKING_OPTIONS,
  PROPERTY_CATEGORIES,
  type AvailabilityStatus,
  type FurnishingType,
  type ListingType,
  type PropertyCategory,
  type PropertyFormInput,
  type PropertyImage,
} from '../../types';

const INITIAL_FORM: PropertyFormInput = {
  title: '',
  description: '',
  category: 'Apartment',
  listingType: 'sale',
  price: 0,
  city: '',
  locality: '',
  address: '',
  bedrooms: 2,
  bathrooms: 2,
  balcony: 1,
  carpetArea: 0,
  builtUpArea: 0,
  furnishing: 'Semi-Furnished',
  floor: 1,
  totalFloors: 10,
  parking: '1 Covered',
  amenities: ['24x7 Security', 'Lift / Elevator', 'Power Backup'],
  availabilityStatus: 'available',
  publishStatus: 'published',
  images: [],
  coverImageUrl: '',
  videoUrl: '',
  youtubeUrl: '',
};

interface UploadTracker {
  id: string;
  name: string;
  progress: number;
}

export function PropertyFormPage() {
  const { slug } = useParams<{ slug: string }>();
  const isEditing = Boolean(slug);
  const { userProfile } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState<PropertyFormInput>(INITIAL_FORM);
  const [customAmenity, setCustomAmenity] = useState('');
  const [directImageUrl, setDirectImageUrl] = useState('');
  const [loadingExisting, setLoadingExisting] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploads, setUploads] = useState<UploadTracker[]>([]);

  const folderIdRef = useRef<string>(slug || `draft_${generateRandomCode(8)}`);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isEditing || !slug) return;
    let active = true;
    setLoadingExisting(true);
    getPropertyBySlug(slug)
      .then((prop) => {
        if (!active) return;
        if (!prop) {
          setError('Property not found.');
          setLoadingExisting(false);
          return;
        }
        if (userProfile && prop.ownerId !== userProfile.uid && userProfile.role !== 'admin') {
          setError('You do not have permission to edit this property.');
          setLoadingExisting(false);
          return;
        }
        setForm({
          title: prop.title,
          description: prop.description,
          category: prop.category,
          listingType: prop.listingType,
          price: prop.price,
          city: prop.city,
          locality: prop.locality,
          address: prop.address,
          bedrooms: prop.bedrooms,
          bathrooms: prop.bathrooms,
          balcony: prop.balcony,
          carpetArea: prop.carpetArea,
          builtUpArea: prop.builtUpArea,
          furnishing: prop.furnishing,
          floor: prop.floor,
          totalFloors: prop.totalFloors,
          parking: prop.parking,
          amenities: prop.amenities || [],
          availabilityStatus: prop.availabilityStatus,
          publishStatus: prop.publishStatus === 'draft' ? 'draft' : 'published',
          images: prop.images || [],
          coverImageUrl: prop.coverImageUrl || prop.images?.[0]?.url || '',
          videoUrl: prop.videoUrl || '',
          youtubeUrl: prop.youtubeUrl || '',
        });
        setLoadingExisting(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractFriendlyErrorMessage(err));
        setLoadingExisting(false);
      });
    return () => {
      active = false;
    };
  }, [isEditing, slug, userProfile]);

  const atPlanLimit =
    !isEditing &&
    userProfile &&
    userProfile.role !== 'admin' &&
    userProfile.activePropertyCount >= userProfile.propertyLimit;

  function toggleAmenity(amenity: string) {
    setForm((prev) => {
      const exists = prev.amenities.includes(amenity);
      if (exists) {
        return { ...prev, amenities: prev.amenities.filter((a) => a !== amenity) };
      }
      if (prev.amenities.length >= FIELD_LIMITS.amenitiesMaxCount) {
        return prev;
      }
      return { ...prev, amenities: [...prev.amenities, amenity] };
    });
  }

  function addCustomAmenity() {
    const clean = customAmenity.trim().slice(0, FIELD_LIMITS.amenityItemMax);
    if (!clean) return;
    if (!form.amenities.includes(clean) && form.amenities.length < FIELD_LIMITS.amenitiesMaxCount) {
      setForm((prev) => ({ ...prev, amenities: [...prev.amenities, clean] }));
    }
    setCustomAmenity('');
  }

  async function handleFileSelection(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length || !userProfile) return;
    setUploadError(null);

    const remainingSlots = FIELD_LIMITS.imagesMaxCount - form.images.length;
    if (remainingSlots <= 0) {
      setUploadError(`Maximum ${FIELD_LIMITS.imagesMaxCount} photos allowed per property.`);
      return;
    }

    const batch = files.slice(0, remainingSlots);
    for (const file of batch) {
      const validationMsg = validateImageFile(file);
      if (validationMsg) {
        setUploadError(validationMsg);
        continue;
      }

      const trackerId = `${Date.now()}_${file.name}`;
      setUploads((prev) => [...prev, { id: trackerId, name: file.name, progress: 5 }]);

      try {
        const uploaded = await uploadPropertyImage({
          agentId: userProfile.uid,
          propertyFolderId: folderIdRef.current,
          file,
          onProgress: (pct) => {
            setUploads((prev) =>
              prev.map((u) => (u.id === trackerId ? { ...u, progress: pct } : u))
            );
          },
        });

        setForm((prev) => {
          const nextImages = [...prev.images, uploaded];
          return {
            ...prev,
            images: nextImages,
            coverImageUrl: prev.coverImageUrl || uploaded.url,
          };
        });
      } catch (err) {
        setUploadError(extractFriendlyErrorMessage(err));
      } finally {
        setUploads((prev) => prev.filter((u) => u.id !== trackerId));
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function handleAddImageUrl() {
    setUploadError(null);
    const safeUrl = sanitizeExternalUrl(directImageUrl);
    if (!safeUrl) {
      setUploadError('Enter a valid https:// image URL.');
      return;
    }
    if (form.images.length >= FIELD_LIMITS.imagesMaxCount) {
      setUploadError(`Maximum ${FIELD_LIMITS.imagesMaxCount} images allowed per property.`);
      return;
    }
    const newImg: PropertyImage = {
      url: safeUrl,
      storagePath: '',
      name: 'External Photo',
    };
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, newImg],
      coverImageUrl: prev.coverImageUrl || safeUrl,
    }));
    setDirectImageUrl('');
  }

  async function handleRemoveImage(img: PropertyImage) {
    if (img.storagePath) {
      await deleteStorageAsset(img.storagePath);
    }
    setForm((prev) => {
      const remaining = prev.images.filter((item) => item.url !== img.url);
      const nextCover =
        prev.coverImageUrl === img.url ? remaining[0]?.url || '' : prev.coverImageUrl;
      return { ...prev, images: remaining, coverImageUrl: nextCover };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userProfile) return;
    setError(null);

    if (uploads.length > 0) {
      setError('Wait for active photo uploads to finish before saving.');
      return;
    }

    setSaving(true);
    try {
      if (isEditing && slug) {
        await updateProperty(slug, form);
        navigate('/dashboard/properties', { replace: true });
      } else {
        const created = await createProperty(userProfile, form);
        navigate(`/property/${created.slug}`, { replace: true });
      }
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loadingExisting) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="h-96 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6 pb-12">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Link
            to="/dashboard/properties"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#0B1B36] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to My Properties
          </Link>
          <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">
            {isEditing ? 'Edit Property Listing' : 'Add New Property'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isEditing
              ? `Updating public listing /property/${slug}`
              : 'Creates a unique collision-resistant public URL ready for client sharing.'}
          </p>
        </div>
      </div>

      {atPlanLimit && (
        <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-amber-900">
              Plan Listing Limit Reached ({userProfile?.activePropertyCount} /{' '}
              {userProfile?.propertyLimit})
            </p>
            <p className="text-xs text-amber-800 mt-1">
              Your current {userProfile?.subscriptionPlan} plan allows up to{' '}
              {userProfile?.propertyLimit} active properties. Request a plan upgrade or remove an
              existing listing to add more.
            </p>
          </div>
          <Link
            to="/dashboard/subscription"
            className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg whitespace-nowrap shrink-0"
          >
            Upgrade Plan
          </Link>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Section 1: Basic Information */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B36]">01. Basic Property Details</h2>

          <div>
            <label htmlFor="prop-title" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Property Title *
            </label>
            <input
              id="prop-title"
              type="text"
              required
              minLength={3}
              maxLength={FIELD_LIMITS.titleMax}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Spacious 2BHK Corner Residence with Creek View"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prop-cat" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Property Category *
              </label>
              <select
                id="prop-cat"
                value={form.category}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category: e.target.value as PropertyCategory }))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                {PROPERTY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prop-type" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Sale or Rent *
              </label>
              <select
                id="prop-type"
                value={form.listingType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, listingType: e.target.value as ListingType }))
                }
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                <option value="sale">For Sale</option>
                <option value="rent">For Rent</option>
              </select>
            </div>

            <div>
              <label htmlFor="prop-price" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Price (₹ INR) *
              </label>
              <input
                id="prop-price"
                type="number"
                required
                min={1}
                value={form.price || ''}
                onChange={(e) => setForm((p) => ({ ...p, price: Number(e.target.value) }))}
                placeholder={form.listingType === 'rent' ? '45000' : '14500000'}
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prop-desc" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Description *
            </label>
            <textarea
              id="prop-desc"
              rows={4}
              required
              minLength={10}
              maxLength={FIELD_LIMITS.descriptionMax}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Describe the floor plan, natural light, connectivity, society highlights, and possession status..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>
        </section>

        {/* Section 2: Location */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B36]">02. Location</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prop-city" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                City *
              </label>
              <input
                id="prop-city"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.cityMax}
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="Thane"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-loc" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
                Locality / Micro-Market *
              </label>
              <input
                id="prop-loc"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.localityMax}
                value={form.locality}
                onChange={(e) => setForm((p) => ({ ...p, locality: e.target.value }))}
                placeholder="Ghodbunder Road"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prop-addr" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Full Street Address / Building Name *
            </label>
            <input
              id="prop-addr"
              type="text"
              required
              minLength={5}
              maxLength={FIELD_LIMITS.addressMax}
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="Tower B, Hiranandani Estate, Patlipada"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>
        </section>

        {/* Section 3: Specifications */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1B36]">03. Specifications & Availability</h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prop-bed" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Bedrooms
              </label>
              <input
                id="prop-bed"
                type="number"
                min={0}
                max={20}
                value={form.bedrooms}
                onChange={(e) => setForm((p) => ({ ...p, bedrooms: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-bath" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Bathrooms
              </label>
              <input
                id="prop-bath"
                type="number"
                min={0}
                max={20}
                value={form.bathrooms}
                onChange={(e) => setForm((p) => ({ ...p, bathrooms: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-balc" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Balconies
              </label>
              <input
                id="prop-balc"
                type="number"
                min={0}
                max={10}
                value={form.balcony}
                onChange={(e) => setForm((p) => ({ ...p, balcony: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-carpet" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Carpet Area (sq.ft.) *
              </label>
              <input
                id="prop-carpet"
                type="number"
                required
                min={1}
                value={form.carpetArea || ''}
                onChange={(e) => setForm((p) => ({ ...p, carpetArea: Number(e.target.value) }))}
                placeholder="840"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-builtup" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Built-Up Area (sq.ft.)
              </label>
              <input
                id="prop-builtup"
                type="number"
                min={0}
                value={form.builtUpArea || ''}
                onChange={(e) => setForm((p) => ({ ...p, builtUpArea: Number(e.target.value) }))}
                placeholder="1080"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-furnish" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Furnishing
              </label>
              <select
                id="prop-furnish"
                value={form.furnishing}
                onChange={(e) =>
                  setForm((p) => ({ ...p, furnishing: e.target.value as FurnishingType }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                {FURNISHING_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prop-floor" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Floor Number
              </label>
              <input
                id="prop-floor"
                type="number"
                min={-2}
                max={150}
                value={form.floor}
                onChange={(e) => setForm((p) => ({ ...p, floor: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-tfloors" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Total Floors
              </label>
              <input
                id="prop-tfloors"
                type="number"
                min={1}
                max={150}
                value={form.totalFloors}
                onChange={(e) => setForm((p) => ({ ...p, totalFloors: Number(e.target.value) }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-parking" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Parking
              </label>
              <select
                id="prop-parking"
                value={form.parking}
                onChange={(e) => setForm((p) => ({ ...p, parking: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                {PARKING_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="prop-avail" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Availability Status
              </label>
              <select
                id="prop-avail"
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    availabilityStatus: e.target.value as AvailabilityStatus,
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                <option value="available">Available</option>
                <option value="sold">Sold</option>
                <option value="rented">Rented</option>
              </select>
            </div>

            <div>
              <label htmlFor="prop-pub" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Link Visibility
              </label>
              <select
                id="prop-pub"
                value={form.publishStatus}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    publishStatus: e.target.value as 'published' | 'draft',
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#059669] focus:outline-none"
              >
                <option value="published">Published (Public Link Live)</option>
                <option value="draft">Draft (Private to Agent)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Section 4: Amenities */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B36]">04. Amenities</h2>
            <span className="text-xs font-mono text-slate-500">
              {form.amenities.length} / {FIELD_LIMITS.amenitiesMaxCount} selected
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {AMENITY_OPTIONS.map((amenity) => {
              const selected = form.amenities.includes(amenity);
              return (
                <button
                  key={amenity}
                  type="button"
                  onClick={() => toggleAmenity(amenity)}
                  className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                    selected
                      ? 'bg-emerald-50 border-[#059669] text-[#0B1B36]'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Check
                    className={`w-3.5 h-3.5 shrink-0 ${
                      selected ? 'text-[#059669]' : 'text-slate-300'
                    }`}
                  />
                  <span className="truncate">{amenity}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="text"
              maxLength={FIELD_LIMITS.amenityItemMax}
              value={customAmenity}
              onChange={(e) => setCustomAmenity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addCustomAmenity();
                }
              }}
              placeholder="Add custom amenity (e.g. Private Terrace)..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
            <button
              type="button"
              onClick={addCustomAmenity}
              className="px-4 py-2 text-xs font-semibold text-[#0B1B36] bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              Add Amenity
            </button>
          </div>
        </section>

        {/* Section 5: Media & Video */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0B1B36]">05. Photos & Video Walkthrough</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                JPEG, PNG, or WebP up to 5 MB each · Automatically compressed for fast mobile views
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500">
              {form.images.length} / {FIELD_LIMITS.imagesMaxCount}
            </span>
          </div>

          {uploadError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {uploadError}
            </div>
          )}

          {/* Upload Zone */}
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-[#F8FAFC]">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelection}
              className="hidden"
              id="property-photo-upload"
            />
            <ImagePlus className="w-8 h-8 text-slate-400 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#0B1B36] mb-1">
              Upload Property Photographs to Firebase Storage
            </p>
            <p className="text-xs text-slate-500 mb-4">
              Select multiple files at once, then choose your cover image below.
            </p>
            <label
              htmlFor="property-photo-upload"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg cursor-pointer transition-colors"
            >
              <Upload className="w-4 h-4" />
              Select Images
            </label>
          </div>

          {/* Active Upload Progress Bars */}
          {uploads.length > 0 && (
            <div className="space-y-2.5">
              {uploads.map((u) => (
                <div key={u.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#0B1B36] truncate">{u.name}</span>
                    <span className="font-mono text-[#059669]">{u.progress}%</span>
                  </div>
                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#059669] transition-all"
                      style={{ width: `${u.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Optional Direct HTTPS Photo URL input */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="url"
              value={directImageUrl}
              onChange={(e) => setDirectImageUrl(e.target.value)}
              placeholder="Or attach an existing HTTPS image URL..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddImageUrl}
              className="px-4 py-2 text-xs font-semibold text-[#0B1B36] bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              Add URL
            </button>
          </div>

          {/* Image Preview & Cover Selector Grid */}
          {form.images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {form.images.map((img) => {
                const isCover = form.coverImageUrl === img.url;
                return (
                  <div
                    key={img.url}
                    className={`rounded-lg overflow-hidden border ${
                      isCover ? 'border-[#059669] ring-1 ring-[#059669]' : 'border-slate-200'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-slate-100 relative">
                      <img
                        src={img.url}
                        alt={img.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2 bg-white flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, coverImageUrl: img.url }))}
                        className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded ${
                          isCover
                            ? 'text-[#059669] bg-emerald-50'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Star className="w-3 h-3" />
                        {isCover ? 'Cover' : 'Set Cover'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveImage(img)}
                        aria-label={`Remove ${img.name}`}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Video & YouTube Links */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label htmlFor="prop-yt" className="block text-xs font-medium text-[#0B1B36] mb-1">
                YouTube Walkthrough Link (Optional)
              </label>
              <input
                id="prop-yt"
                type="url"
                maxLength={FIELD_LIMITS.videoUrlMax}
                value={form.youtubeUrl}
                onChange={(e) => setForm((p) => ({ ...p, youtubeUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prop-vid" className="block text-xs font-medium text-[#0B1B36] mb-1">
                Direct Video URL (Optional)
              </label>
              <input
                id="prop-vid"
                type="url"
                maxLength={FIELD_LIMITS.videoUrlMax}
                value={form.videoUrl}
                onChange={(e) => setForm((p) => ({ ...p, videoUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3">
          <Link
            to="/dashboard/properties"
            className="px-5 py-2.5 text-sm font-medium text-slate-600 hover:text-[#0B1B36]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving || Boolean(atPlanLimit) || uploads.length > 0}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors disabled:opacity-50"
          >
            {saving
              ? 'Saving Property...'
              : isEditing
              ? 'Save Changes'
              : 'Publish Property & Generate Link'}
          </button>
        </div>
      </form>
    </div>
  );
}
