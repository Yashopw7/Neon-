import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Bath,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flag,
  Layers,
  MapPin,
  Maximize2,
  MessageCircle,
  Phone,
  PlayCircle,
  Share2,
  Sofa,
  X,
} from 'lucide-react';
import { SafeImage } from '../components/SafeImage';
import {
  createInquiry,
  createPropertyReport,
  getPropertyBySlug,
  getPublicAgent,
  recordPropertyView,
} from '../services/firestoreService';
import {
  buildWhatsAppUrl,
  extractYouTubeEmbedUrl,
  formatExactINR,
  formatINR,
  formatTimestamp,
  getPublicPropertyUrl,
  isValidPhoneNumber,
  sanitizeExternalUrl,
} from '../lib/utils';
import { extractFriendlyErrorMessage } from '../lib/firebase';
import {
  REPORT_REASON_LABELS,
  type Property,
  type PublicAgent,
  type ReportReason,
} from '../types';

export function PublicPropertyPage() {
  const { slug } = useParams<{ slug: string }>();

  const [property, setProperty] = useState<Property | null>(null);
  const [agent, setAgent] = useState<PublicAgent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Inquiry form state
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [inquirySubmitting, setInquirySubmitting] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  // Report modal state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reporterName, setReporterName] = useState('');
  const [reporterEmail, setReporterEmail] = useState('');
  const [reportReason, setReportReason] = useState<ReportReason>('fake_listing');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!slug) {
      setLoading(false);
      setError('Invalid property link.');
      return;
    }

    setLoading(true);
    setError(null);

    getPropertyBySlug(slug)
      .then(async (prop) => {
        if (!active) return;
        if (!prop) {
          setProperty(null);
          setLoading(false);
          return;
        }
        setProperty(prop);
        setInquiryMessage(
          `Hello, I am interested in "${prop.title}" (${prop.locality}, ${prop.city}). Please share more details and site visit availability.`
        );

        // Fetch public agent contact card & log session view
        const [agentRes] = await Promise.allSettled([
          getPublicAgent(prop.ownerId),
          recordPropertyView(prop),
        ]);
        if (!active) return;
        if (agentRes.status === 'fulfilled') {
          setAgent(agentRes.value);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractFriendlyErrorMessage(err));
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const galleryUrls: { url: string; name: string }[] = (() => {
    if (!property) return [];
    const list: { url: string; name: string }[] = [];
    if (property.coverImageUrl) {
      list.push({ url: property.coverImageUrl, name: property.title });
    }
    for (const img of property.images || []) {
      if (img.url && !list.some((item) => item.url === img.url)) {
        list.push({ url: img.url, name: img.name || property.title });
      }
    }
    return list;
  })();

  const propertyUrl = property ? getPublicPropertyUrl(property.slug) : '';
  const priceDisplay = property ? formatINR(property.price, property.listingType) : '';
  const locationDisplay = property ? `${property.locality}, ${property.city}` : '';
  const agentContactPhone = agent?.whatsappNumber || agent?.phone || '';
  const whatsappUrl =
    property && agentContactPhone
      ? buildWhatsAppUrl({
          agentPhone: agentContactPhone,
          propertyTitle: property.title,
          propertySlug: property.slug,
          location: locationDisplay,
          priceFormatted: priceDisplay,
          propertyUrl,
        })
      : null;

  const youtubeEmbed = property?.youtubeUrl ? extractYouTubeEmbedUrl(property.youtubeUrl) : null;
  const safeVideoUrl = property?.videoUrl ? sanitizeExternalUrl(property.videoUrl) : '';

  async function handleShare() {
    if (!property) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${property.title} — ${priceDisplay}`,
          text: `${property.title} in ${locationDisplay} (${priceDisplay})`,
          url: propertyUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(propertyUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(false);
    }
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!property) return;
    setInquiryError(null);

    if (customerName.trim().length < 2) {
      setInquiryError('Please enter your full name.');
      return;
    }
    if (!isValidPhoneNumber(customerPhone)) {
      setInquiryError('Please enter a valid 10-digit phone number.');
      return;
    }

    setInquirySubmitting(true);
    try {
      await createInquiry({
        property,
        customerName,
        customerPhone,
        customerEmail,
        message: inquiryMessage,
        channel: 'form',
      });
      setInquirySuccess(true);
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
    } catch (err) {
      setInquiryError(extractFriendlyErrorMessage(err));
    } finally {
      setInquirySubmitting(false);
    }
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!property) return;
    setReportError(null);

    setReportSubmitting(true);
    try {
      await createPropertyReport({
        property,
        reporterName,
        reporterEmail,
        reason: reportReason,
        details: reportDetails,
      });
      setReportSuccess(true);
      setReporterName('');
      setReporterEmail('');
      setReportDetails('');
    } catch (err) {
      setReportError(extractFriendlyErrorMessage(err));
    } finally {
      setReportSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <header className="bg-white border-b border-slate-200 h-16 flex items-center px-6">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
            <span className="text-xl font-extrabold text-[#0B1B36] font-display">PropNexa</span>
            <div className="h-8 w-24 bg-slate-100 rounded-lg animate-pulse" />
          </div>
        </header>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
          <div className="h-96 bg-slate-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-4">
              <div className="h-8 w-2/3 bg-slate-200 rounded animate-pulse" />
              <div className="h-4 w-1/3 bg-slate-200 rounded animate-pulse" />
              <div className="h-32 bg-slate-200 rounded-xl animate-pulse" />
            </div>
            <div className="lg:col-span-4 h-80 bg-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="bg-white border-b border-slate-200 h-16 flex items-center px-6">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between">
            <Link to="/" className="text-xl font-extrabold text-[#0B1B36] font-display">
              PropNexa
            </Link>
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 hover:text-[#0B1B36] whitespace-nowrap"
            >
              Back to Home
            </Link>
          </div>
        </header>
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
            <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-[#0B1B36] mb-2">Property Not Available</h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              {error ||
                'This property link may have been unpublished, removed, or the URL slug is incorrect.'}
            </p>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Explore PropNexa
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusText =
    property.availabilityStatus === 'sold'
      ? 'Sold'
      : property.availabilityStatus === 'rented'
      ? 'Rented'
      : 'Available';

  const statusColorClass =
    property.availabilityStatus === 'available'
      ? 'text-[#059669]'
      : property.availabilityStatus === 'sold'
      ? 'text-red-700'
      : 'text-amber-700';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="text-xl font-extrabold tracking-tight text-[#0B1B36] whitespace-nowrap shrink-0 font-display"
          >
            PropNexa
          </Link>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0B1B36] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedLink ? (
                <>
                  <Check className="w-4 h-4 text-[#059669]" />
                  Link Copied
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  Share Link
                </>
              )}
            </button>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Agent
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20">
        {/* Top Metadata & Headline */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
              <span className="font-medium text-[#0B1B36]">{property.category}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">For {property.listingType}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${statusColorClass}`}>{statusText}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-500">ID: {property.slug}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0B1B36] tracking-tight mb-2">
              {property.title}
            </h1>
            <p className="inline-flex items-center gap-1.5 text-sm sm:text-base text-slate-600">
              <MapPin className="w-4 h-4 text-[#059669] shrink-0" />
              {property.address}, {property.locality}, {property.city}
            </p>
          </div>

          <div className="lg:text-right shrink-0">
            <p className="text-2xl sm:text-3xl font-extrabold text-[#0B1B36] font-mono tabular-nums">
              {priceDisplay}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
              {formatExactINR(property.price)}
              {property.carpetArea > 0 && property.listingType === 'sale' && (
                <>
                  {' · '}₹{Math.round(property.price / property.carpetArea).toLocaleString('en-IN')}{' '}
                  / sq.ft.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Main Gallery */}
        <section className="mb-10">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="relative aspect-[16/9] max-h-[540px] w-full bg-[#0B1B36]">
              <SafeImage
                src={galleryUrls[activeImageIdx]?.url}
                alt={galleryUrls[activeImageIdx]?.name || property.title}
                fallbackLabel={property.title}
                className="w-full h-full object-cover"
                eager
              />
              {galleryUrls.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev === 0 ? galleryUrls.length - 1 : prev - 1))
                    }
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-[#0B1B36]/80 hover:bg-[#0B1B36] text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev === galleryUrls.length - 1 ? 0 : prev + 1))
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-[#0B1B36]/80 hover:bg-[#0B1B36] text-white flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
              {galleryUrls.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0B1B36]/85 hover:bg-[#0B1B36] rounded-lg transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  View Fullscreen ({activeImageIdx + 1} / {galleryUrls.length})
                </button>
              )}
            </div>

            {galleryUrls.length > 1 && (
              <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2.5 overflow-x-auto">
                {galleryUrls.map((img, idx) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`relative w-24 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
                      idx === activeImageIdx ? 'border-[#059669]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={img.url} alt={img.name} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Two-Column Content + Agent Contact Rail */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Specifications, Description, Amenities, Video */}
          <div className="lg:col-span-8 space-y-8">
            {/* Key Specifications Strip */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#0B1B36] mb-5">Property Specifications</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5">
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
                    <BedDouble className="w-3.5 h-3.5 text-[#059669]" />
                    Bedrooms
                  </p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.bedrooms} BHK
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
                    <Bath className="w-3.5 h-3.5 text-[#059669]" />
                    Bathrooms
                  </p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.bathrooms}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1">Balconies</p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.balcony}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1">Carpet Area</p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.carpetArea.toLocaleString('en-IN')} sq.ft.
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1">Built-Up Area</p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.builtUpArea > 0
                      ? `${property.builtUpArea.toLocaleString('en-IN')} sq.ft.`
                      : 'Not specified'}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
                    <Sofa className="w-3.5 h-3.5 text-[#059669]" />
                    Furnishing
                  </p>
                  <p className="text-base font-semibold text-[#0B1B36]">{property.furnishing}</p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#059669]" />
                    Floor
                  </p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {property.floor === 0 ? 'Ground' : property.floor} of {property.totalFloors}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1 flex items-center gap-1.5">
                    <Car className="w-3.5 h-3.5 text-[#059669]" />
                    Parking
                  </p>
                  <p className="text-base font-semibold text-[#0B1B36]">
                    {property.parking || 'None'}
                  </p>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500 mb-1">Listed On</p>
                  <p className="text-base font-semibold text-[#0B1B36] font-mono tabular-nums">
                    {formatTimestamp(property.createdAt)}
                  </p>
                </div>
              </div>
            </section>

            {/* Description */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <h2 className="text-lg font-bold text-[#0B1B36] mb-4">About This Property</h2>
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
                {property.description}
              </p>
            </section>

            {/* Amenities */}
            {property.amenities && property.amenities.length > 0 && (
              <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
                <h2 className="text-lg font-bold text-[#0B1B36] mb-5">Amenities & Features</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                  {property.amenities.map((amenity) => (
                    <div key={amenity} className="flex items-center gap-2 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>{amenity}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Video / YouTube Walkthrough */}
            {(youtubeEmbed || safeVideoUrl) && (
              <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
                <h2 className="text-lg font-bold text-[#0B1B36] flex items-center gap-2">
                  <PlayCircle className="w-5 h-5 text-[#059669]" />
                  Property Video Tour
                </h2>
                {youtubeEmbed && (
                  <div className="aspect-video w-full rounded-lg overflow-hidden bg-slate-900">
                    <iframe
                      src={youtubeEmbed}
                      title={`${property.title} YouTube tour`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
                {safeVideoUrl && (
                  <div>
                    <a
                      href={safeVideoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#059669] hover:text-[#047857] underline"
                    >
                      Open Direct Walkthrough Video
                    </a>
                  </div>
                )}
              </section>
            )}

            {/* Subtle Report Action */}
            <div className="flex items-center justify-between text-xs text-slate-500 px-1">
              <span>Listing URL: {propertyUrl}</span>
              <button
                type="button"
                onClick={() => {
                  setReportSuccess(false);
                  setReportError(null);
                  setReportModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-red-600 transition-colors"
              >
                <Flag className="w-3.5 h-3.5" />
                Report Listing
              </button>
            </div>
          </div>

          {/* Right Agent Contact Card & Direct Inquiry Form */}
          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            {/* Agent Profile Card */}
            <div className="bg-[#0B1B36] text-white rounded-xl p-6">
              <p className="text-xs font-mono text-emerald-300 mb-4">Listed By</p>
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#13284C] shrink-0 flex items-center justify-center text-lg font-bold text-emerald-300">
                  {agent?.photoURL ? (
                    <SafeImage
                      src={agent.photoURL}
                      alt={agent.displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    (agent?.displayName || 'PN').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold truncate">
                    {agent?.displayName || 'Verified PropNexa Agent'}
                  </h3>
                  {agent?.agencyName && (
                    <p className="text-sm text-slate-300 truncate">{agent.agencyName}</p>
                  )}
                  {(agent?.city || agent?.licenseNumber) && (
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {[agent.city, agent.licenseNumber ? `RERA: ${agent.licenseNumber}` : '']
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              {agent?.bio && (
                <p className="text-xs text-slate-300 leading-relaxed mb-5">{agent.bio}</p>
              )}

              <div className="space-y-2.5">
                {whatsappUrl ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Chat on WhatsApp
                  </a>
                ) : (
                  <p className="text-xs text-slate-300 bg-white/10 rounded-lg p-3">
                    Agent has not added a WhatsApp number yet. Use the inquiry form below to reach
                    them directly.
                  </p>
                )}

                {agent?.phone && isValidPhoneNumber(agent.phone) && (
                  <a
                    href={`tel:${agent.phone}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-white/10 hover:bg-white/15 rounded-lg transition-colors font-mono"
                  >
                    <Phone className="w-4 h-4" />
                    Call {agent.phone}
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleShare}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 border border-white/20 hover:bg-white/10 rounded-lg transition-colors"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copiedLink ? 'Property Link Copied' : 'Copy Property Link'}
                </button>
              </div>
            </div>

            {/* Direct Buyer Inquiry Form */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-[#0B1B36] mb-1">Send Direct Inquiry</h3>
              <p className="text-xs text-slate-500 mb-5">
                No account required. Sent directly to the listing agent's dashboard.
              </p>

              {inquirySuccess ? (
                <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
                  <div className="flex items-center gap-2 font-semibold mb-1">
                    <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                    Inquiry Delivered
                  </div>
                  <p className="text-xs text-emerald-800 leading-relaxed mb-3">
                    Your contact details and message have been logged for the agent.
                  </p>
                  <button
                    type="button"
                    onClick={() => setInquirySuccess(false)}
                    className="text-xs font-semibold text-[#0B1B36] underline"
                  >
                    Send another inquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleInquirySubmit} className="space-y-3.5">
                  {inquiryError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      {inquiryError}
                    </div>
                  )}

                  <div>
                    <label htmlFor="inq-name" className="block text-xs font-medium text-[#0B1B36] mb-1">
                      Your Name *
                    </label>
                    <input
                      id="inq-name"
                      type="text"
                      required
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ananya Deshmukh"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="inq-phone" className="block text-xs font-medium text-[#0B1B36] mb-1">
                      Phone / WhatsApp *
                    </label>
                    <input
                      id="inq-phone"
                      type="tel"
                      required
                      maxLength={20}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 98201 55432"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="inq-email" className="block text-xs font-medium text-[#0B1B36] mb-1">
                      Email (Optional)
                    </label>
                    <input
                      id="inq-email"
                      type="email"
                      maxLength={160}
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="ananya@example.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="inq-msg" className="block text-xs font-medium text-[#0B1B36] mb-1">
                      Message *
                    </label>
                    <textarea
                      id="inq-msg"
                      rows={3}
                      required
                      maxLength={1200}
                      value={inquiryMessage}
                      onChange={(e) => setInquiryMessage(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={inquirySubmitting}
                    className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] hover:bg-[#13284C] rounded-lg transition-colors disabled:opacity-60"
                  >
                    {inquirySubmitting ? 'Sending Inquiry...' : 'Request Callback & Details'}
                  </button>
                </form>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Lightbox Modal */}
      {lightboxOpen && galleryUrls.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen gallery"
            className="absolute top-5 right-5 p-2.5 text-white/80 hover:text-white bg-white/10 rounded-lg"
          >
            <X className="w-6 h-6" />
          </button>

          {galleryUrls.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={() =>
                  setActiveImageIdx((prev) => (prev === 0 ? galleryUrls.length - 1 : prev - 1))
                }
                className="absolute left-5 p-3 text-white bg-white/10 hover:bg-white/20 rounded-lg"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={() =>
                  setActiveImageIdx((prev) => (prev === galleryUrls.length - 1 ? 0 : prev + 1))
                }
                className="absolute right-5 p-3 text-white bg-white/10 hover:bg-white/20 rounded-lg"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="max-w-5xl max-h-[85vh] w-full flex flex-col items-center">
            <img
              src={galleryUrls[activeImageIdx].url}
              alt={galleryUrls[activeImageIdx].name}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto object-contain rounded-lg"
            />
            <p className="text-xs text-slate-300 mt-3 font-mono">
              {activeImageIdx + 1} / {galleryUrls.length} · {property.title}
            </p>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1B36]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-[#0B1B36] font-bold">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                Report Property Listing
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                aria-label="Close report dialog"
                className="p-1.5 text-slate-400 hover:text-[#0B1B36] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportSuccess ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  Thank you. Your report has been logged for review by PropNexa platform
                  administrators.
                </p>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(false)}
                  className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#0B1B36] rounded-lg"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4">
                {reportError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {reportError}
                  </div>
                )}

                <div>
                  <label htmlFor="rep-name" className="block text-xs font-medium text-[#0B1B36] mb-1">
                    Your Name *
                  </label>
                  <input
                    id="rep-name"
                    type="text"
                    required
                    maxLength={80}
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-email" className="block text-xs font-medium text-[#0B1B36] mb-1">
                    Email (Optional)
                  </label>
                  <input
                    id="rep-email"
                    type="email"
                    maxLength={160}
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-reason" className="block text-xs font-medium text-[#0B1B36] mb-1">
                    Reason *
                  </label>
                  <select
                    id="rep-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as ReportReason)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none bg-white"
                  >
                    {(Object.keys(REPORT_REASON_LABELS) as ReportReason[]).map((key) => (
                      <option key={key} value={key}>
                        {REPORT_REASON_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="rep-details" className="block text-xs font-medium text-[#0B1B36] mb-1">
                    Details *
                  </label>
                  <textarea
                    id="rep-details"
                    rows={3}
                    required
                    maxLength={1000}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Provide specific details to help our team investigate..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#0B1B36]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={reportSubmitting}
                    className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-60"
                  >
                    {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
