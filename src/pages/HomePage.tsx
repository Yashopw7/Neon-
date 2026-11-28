import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  MessageSquare,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { SafeImage } from '../components/SafeImage';
import { useAuth } from '../context/AuthContext';
import { listPublishedProperties, listSubscriptionPlans } from '../services/firestoreService';
import { formatINR } from '../lib/utils';
import { DEFAULT_SUBSCRIPTION_PLANS, type Property, type SubscriptionPlanConfig } from '../types';

const HERO_IMG = '/src/assets/images/hero_luxury_residence_1795892254980.jpg';
const PENTHOUSE_IMG = '/src/assets/images/property_penthouse_living_1795892254326.jpg';
const VILLA_IMG = '/src/assets/images/property_modern_villa_1795892256066.jpg';
const COMMERCIAL_IMG = '/src/assets/images/property_commercial_suite_1795892257784.jpg';

const FAQ_ITEMS = [
  {
    q: 'Do buyers or tenants need an account to view my property link?',
    a: 'No. Every published listing receives a permanent, collision-resistant URL such as /property/thane-2bhk-a7k3m9 that opens immediately on any phone or desktop browser without sign-in.',
  },
  {
    q: 'How does the WhatsApp click-to-chat inquiry work?',
    a: 'PropNexa uses the WhatsApp phone number saved in your Agent Profile to build a validated click-to-chat link. When a buyer taps "Chat on WhatsApp", their message is pre-filled with the property title, unique listing ID, locality, price, and exact URL.',
  },
  {
    q: 'Are multiple agencies and independent agents strictly isolated?',
    a: 'Yes. PropNexa is built on multi-tenant Firestore security rules. Each agent can read and modify only their own properties, inquiries, view analytics, and private account records.',
  },
  {
    q: 'How do property limits work across Starter, Professional, and Business plans?',
    a: 'Starter includes up to 5 active properties (₹299/month), Professional up to 25 properties (₹599/month), and Business up to 100 properties (₹999/month). Plan capacity is enforced both in your workspace and at the database rule level. Automated online payments will be enabled in a future phase; upgrade requests can be logged directly from your Subscription tab.',
  },
  {
    q: 'What media formats can I upload for each property?',
    a: 'You can upload up to 15 JPEG, PNG, or WebP photographs (up to 5 MB each, automatically compressed for fast mobile loading), pick a cover photo, and attach a direct video tour URL or YouTube link.',
  },
];

export function HomePage() {
  const { firebaseUser, isEmailVerified } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlanConfig[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [liveProperties, setLiveProperties] = useState<Property[]>([]);
  const [loadingLive, setLoadingLive] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const isAuthenticated = Boolean(firebaseUser && isEmailVerified);

  useEffect(() => {
    let active = true;
    Promise.allSettled([listSubscriptionPlans(), listPublishedProperties(6)]).then(([plansRes, propsRes]) => {
      if (!active) return;
      if (plansRes.status === 'fulfilled' && plansRes.value.length > 0) {
        setPlans(plansRes.value);
      }
      if (propsRes.status === 'fulfilled') {
        setLiveProperties(propsRes.value);
      }
      setLoadingLive(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#0F172A]">
      <Navbar />

      {/* HERO SECTION */}
      <section className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-sm font-medium text-[#059669] mb-4">
                  Every Property. One Powerful Link.
                </p>
                <h1 className="text-[clamp(2.25rem,4.2vw,3.5rem)] font-extrabold tracking-tight text-[#0B1B36] leading-[1.08] mb-6">
                  Showcase Every Property With One Powerful Link.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                  Stop forwarding scattered photos and unstructured text on WhatsApp. PropNexa gives
                  independent real estate agents and agencies a dedicated, client-ready listing page
                  with verified specifications, full galleries, and pre-filled WhatsApp inquiries.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to={isAuthenticated ? '/dashboard' : '/register'}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap"
                  >
                    {isAuthenticated ? 'Go to Agent Dashboard' : 'Create Agent Account'}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0B1B36] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Agent Sign In
                  </Link>
                </div>
              </div>

              <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 gap-6">
                <div>
                  <p className="text-xs text-slate-500 mb-1">Public Listing URL</p>
                  <p className="text-sm font-semibold text-[#0B1B36] font-mono">/property/slug</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 mb-1">Buyer Access</p>
                  <p className="text-sm font-semibold text-[#0B1B36]">Zero Login Required</p>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <p className="text-xs text-slate-500 mb-1">Inquiry Handoff</p>
                  <p className="text-sm font-semibold text-[#0B1B36]">Direct WhatsApp + CRM</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-slate-200 min-h-[340px] lg:min-h-[460px]">
              <SafeImage
                src={HERO_IMG}
                alt="Modern glass and limestone luxury residential tower at golden hour"
                className="w-full h-full object-cover lg:absolute lg:inset-0"
                eager
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B36]/85 via-[#0B1B36]/20 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 p-6 sm:p-8 text-white">
                <p className="text-xs font-mono text-emerald-300 mb-1.5">
                  propnexa.app/property/thane-3bhk-k7m2p4
                </p>
                <p className="text-lg sm:text-xl font-bold leading-snug mb-1">
                  Client-ready listing presentations built in under two minutes
                </p>
                <p className="text-sm text-slate-200">
                  Full specifications · Compressed HD galleries · Instant WhatsApp inquiry context
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE PUBLISHED LISTINGS FROM FIRESTORE (ONLY SHOWN WHEN REAL LISTINGS EXIST) */}
      {!loadingLive && liveProperties.length > 0 && (
        <section className="py-16 bg-[#F8FAFC] border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-sm font-medium text-[#059669] mb-2">Live on PropNexa</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1B36] tracking-tight">
                  Recently Published Property Links
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Real agent listings currently published on the platform. Open any link to view the public buyer page.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {liveProperties.map((prop) => (
                <Link
                  key={prop.slug}
                  to={`/property/${prop.slug}`}
                  className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors flex flex-col"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 relative">
                    <SafeImage
                      src={prop.coverImageUrl || prop.images?.[0]?.url}
                      alt={prop.title}
                      fallbackLabel={prop.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                        <span>{prop.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">For {prop.listingType}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize font-medium text-[#059669]">
                          {prop.availabilityStatus}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#0B1B36] group-hover:text-[#059669] transition-colors line-clamp-1 mb-1">
                        {prop.title}
                      </h3>
                      <p className="text-sm text-slate-600 mb-4 line-clamp-1">
                        {prop.locality}, {prop.city}
                      </p>
                    </div>
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="text-base font-bold text-[#0B1B36] font-mono tabular-nums">
                        {formatINR(prop.price, prop.listingType)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] whitespace-nowrap">
                        View Listing
                        <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* PLATFORM BENEFITS & HOW IT WORKS */}
      <section id="how-it-works" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-sm font-medium text-[#059669] mb-2">How PropNexa Works</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B1B36] tracking-tight mb-4">
              From raw property details to a shareable closing link in three steps.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Built for real estate advisors who need structured inventory control without paying
              portal listing fees or losing leads to competing brokers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t border-slate-200 pt-6">
              <p className="text-sm font-mono font-semibold text-[#059669] mb-3">01</p>
              <h3 className="text-lg font-bold text-[#0B1B36] mb-2.5">
                Add Property & Media Once
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Enter carpet area, built-up area, floor plan specs, furnishing, parking, amenities,
                and upload compressed HD photos with a chosen cover frame and optional YouTube tour.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6">
              <p className="text-sm font-mono font-semibold text-[#059669] mb-3">02</p>
              <h3 className="text-lg font-bold text-[#0B1B36] mb-2.5">
                Share One Clean Listing Link
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                PropNexa generates a unique, collision-resistant URL for every listing. Share it via
                WhatsApp broadcasts, Instagram bio, SMS, or client emails—no third-party broker ads
                beside your inventory.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-6">
              <p className="text-sm font-mono font-semibold text-[#059669] mb-3">03</p>
              <h3 className="text-lg font-bold text-[#0B1B36] mb-2.5">
                Capture Structured Buyer Inquiries
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Interested buyers tap your WhatsApp button with the property title, listing ID,
                price, and URL pre-populated, or submit an inquiry directly into your dashboard lead
                queue.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ASYMMETRIC FEATURE SHOWCASE */}
      <section id="features" className="py-20 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-sm font-medium text-[#059669] mb-2">Platform Capabilities</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B1B36] tracking-tight mb-4">
              Every detail structured for high-trust property presentations.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Marquee Wide Card */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
              <div className="aspect-[16/10] w-full overflow-hidden">
                <SafeImage
                  src={PENTHOUSE_IMG}
                  alt="Sunlit contemporary 3BHK luxury living room photography"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                    <ImageIcon className="w-4 h-4 text-[#059669]" />
                    <span>Visual Media Pipeline</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#0B1B36] mb-2.5">
                    Optimized Photo Galleries, Cover Selection & Video Walkthroughs
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Upload multiple listing photographs directly to Firebase Storage with automatic
                    client-side compression, upload progress feedback, cover image selection, and
                    embedded YouTube or direct video walkthroughs.
                  </p>
                </div>
              </div>
            </div>

            {/* Secondary Vertical Stack */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-[#0B1B36] text-white rounded-xl p-6 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <MessageSquare className="w-5 h-5 text-emerald-400 mb-4" />
                  <h3 className="text-xl font-bold mb-2.5">
                    Pre-Filled WhatsApp Buyer Handoff
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed mb-5">
                    Eliminate "Which flat are you asking about?" replies. Every public listing page
                    generates a URL-encoded WhatsApp link using your verified contact number with
                    the exact listing title, ID, locality, price, and URL.
                  </p>
                </div>
                <div className="pt-4 border-t border-white/15 font-mono text-xs text-emerald-300 leading-relaxed">
                  Property: Skyline 3BHK Residence · ID: thane-3bhk-a7k3m9 · ₹1.85 Cr
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2">
                <div className="aspect-[4/3] sm:aspect-auto">
                  <SafeImage
                    src={VILLA_IMG}
                    alt="Contemporary luxury villa exterior at twilight"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col justify-center">
                  <Link2 className="w-4 h-4 text-[#059669] mb-2.5" />
                  <h3 className="text-base font-bold text-[#0B1B36] mb-1.5">
                    Collision-Resistant Slugs
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Clean, readable property links generated per city and configuration so no two
                    agents ever overwrite each other's URLs.
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Split Row */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2">
              <div className="aspect-[4/3] sm:aspect-auto">
                <SafeImage
                  src={COMMERCIAL_IMG}
                  alt="Grade-A commercial office interior with glass facade"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 flex flex-col justify-center">
                <SlidersHorizontal className="w-4 h-4 text-[#059669] mb-2.5" />
                <h3 className="text-base font-bold text-[#0B1B36] mb-1.5">
                  Residential & Commercial Ready
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Supports apartments, villas, penthouses, plots, retail shops, and Grade-A offices
                  for sale or rent.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                <ShieldCheck className="w-4 h-4 text-[#059669]" />
                <span>Multi-Tenant Security Architecture</span>
              </div>
              <h3 className="text-xl font-bold text-[#0B1B36] mb-2.5">
                Database-Enforced Isolation & Role Governance
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every listing is bound to its agent's authenticated UID. Private accounts, buyer
                inquiries, and property view records are isolated via strict Firestore Security
                Rules, while public pages expose only published listings and approved agent contact
                cards.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PRICING PLANS */}
      <section id="pricing" className="py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <p className="text-sm font-medium text-[#059669] mb-2">Subscription Plans</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-[#0B1B36] tracking-tight mb-4">
              Transparent monthly capacity built for solo brokers and growing agencies.
            </h2>
            <p className="text-base text-slate-600">
              Every new agent begins on Starter with instant access to listing creation. Upgrade
              capacity anytime as your portfolio expands.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {plans.map((plan) => {
              const isHighlighted = plan.planId === 'professional';
              return (
                <div
                  key={plan.planId}
                  className={`rounded-xl p-7 flex flex-col justify-between border ${
                    isHighlighted
                      ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                      : 'bg-white text-[#0F172A] border-slate-200'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-4 mb-2">
                      <h3 className="text-xl font-bold">{plan.name}</h3>
                      <span
                        className={`text-xs font-mono ${
                          isHighlighted ? 'text-emerald-300' : 'text-[#059669]'
                        }`}
                      >
                        Up to {plan.propertyLimit} properties
                      </span>
                    </div>
                    <p
                      className={`text-sm mb-6 leading-relaxed ${
                        isHighlighted ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {plan.tagline}
                    </p>

                    <div className="mb-6 pb-6 border-b border-current/10">
                      <span className="text-4xl font-extrabold font-mono tabular-nums">
                        ₹{plan.monthlyPriceInr}
                      </span>
                      <span
                        className={`text-sm ml-1.5 ${
                          isHighlighted ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        / month
                      </span>
                    </div>

                    <ul className="space-y-3 mb-8">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm">
                          <Check
                            className={`w-4 h-4 mt-0.5 shrink-0 ${
                              isHighlighted ? 'text-emerald-400' : 'text-[#059669]'
                            }`}
                          />
                          <span className={isHighlighted ? 'text-slate-200' : 'text-slate-700'}>
                            {feat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    to={isAuthenticated ? '/dashboard/subscription' : '/register'}
                    className={`block w-full text-center px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                      isHighlighted
                        ? 'bg-[#059669] hover:bg-[#047857] text-white'
                        : 'bg-[#0B1B36] hover:bg-[#13284C] text-white'
                    }`}
                  >
                    {isAuthenticated ? 'Manage Plan' : `Start with ${plan.name}`}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 bg-[#F8FAFC] border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <p className="text-sm font-medium text-[#059669] mb-2">Frequently Asked Questions</p>
            <h2 className="text-3xl font-bold text-[#0B1B36] tracking-tight">
              Clear answers before you onboard your portfolio.
            </h2>
          </div>

          <div className="divide-y divide-slate-200 border-y border-slate-200 bg-white rounded-xl overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                    aria-expanded={isOpen}
                  >
                    <span className="text-base font-semibold text-[#0B1B36]">{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#059669]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CONVERSION CTA */}
      <section className="py-20 bg-[#0B1B36] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2 className="text-3xl font-bold tracking-tight mb-3">
              Ready to give every mandate its own clean link?
            </h2>
            <p className="text-base text-slate-300 leading-relaxed">
              Create your verified agent workspace and publish your first interactive property page
              with direct WhatsApp inquiries today.
            </p>
          </div>
          <Link
            to={isAuthenticated ? '/dashboard/add-property' : '/register'}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {isAuthenticated ? 'Add New Property' : 'Create Free Agent Account'}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* QUIET FOOTER */}
      <footer className="bg-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <span className="text-lg font-extrabold tracking-tight text-[#0B1B36] font-display">
              PropNexa
            </span>
            <p className="text-xs text-slate-500 mt-1">
              Every Property. One Powerful Link. · Multi-Tenant Real Estate SaaS
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <a href="/#how-it-works" className="hover:text-[#0B1B36]">
              How It Works
            </a>
            <a href="/#features" className="hover:text-[#0B1B36]">
              Features
            </a>
            <a href="/#pricing" className="hover:text-[#0B1B36]">
              Pricing
            </a>
            <Link to="/login" className="hover:text-[#0B1B36]">
              Agent Login
            </Link>
            <Link to="/register" className="hover:text-[#0B1B36]">
              Register
            </Link>
          </div>

          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} PropNexa. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
