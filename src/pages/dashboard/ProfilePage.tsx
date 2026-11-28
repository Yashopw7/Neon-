import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Upload } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { updateAgentProfile } from '../../services/firestoreService';
import { uploadAgentAvatar, validateImageFile } from '../../services/storageService';
import { extractFriendlyErrorMessage } from '../../lib/firebase';
import { isValidPhoneNumber, normalizeWhatsAppDigits } from '../../lib/utils';
import { SafeImage } from '../../components/SafeImage';
import { FIELD_LIMITS } from '../../types';

export function ProfilePage() {
  const { userProfile } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [city, setCity] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState('');

  const [saving, setSaving] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState<number | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userProfile) return;
    setDisplayName(userProfile.displayName || '');
    setPhone(userProfile.phone || '');
    setWhatsappNumber(userProfile.whatsappNumber || userProfile.phone || '');
    setAgencyName(userProfile.agencyName || '');
    setCity(userProfile.city || '');
    setLicenseNumber(userProfile.licenseNumber || '');
    setBio(userProfile.bio || '');
    setPhotoURL(userProfile.photoURL || '');
  }, [userProfile]);

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !userProfile) return;
    setError(null);
    const validationErr = validateImageFile(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setAvatarProgress(10);
    try {
      const url = await uploadAgentAvatar({
        agentId: userProfile.uid,
        file,
        onProgress: (pct) => setAvatarProgress(pct),
      });
      setPhotoURL(url);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setAvatarProgress(null);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!userProfile) return;
    setError(null);
    setSavedNotice(false);

    if (displayName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim() && !isValidPhoneNumber(phone)) {
      setError('Phone number must contain 10 to 15 digits.');
      return;
    }
    if (whatsappNumber.trim() && !isValidPhoneNumber(whatsappNumber)) {
      setError('WhatsApp number must contain 10 to 15 digits.');
      return;
    }

    setSaving(true);
    try {
      await updateAgentProfile(userProfile.uid, {
        displayName,
        phone,
        whatsappNumber: whatsappNumber || phone,
        agencyName,
        city,
        licenseNumber,
        bio,
        photoURL,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const previewWaValid = isValidPhoneNumber(whatsappNumber || phone);
  const previewWaDigits = previewWaValid ? normalizeWhatsAppDigits(whatsappNumber || phone) : '';

  return (
    <div className="max-w-3xl space-y-6 pb-10">
      <div>
        <h1 className="text-2xl font-bold text-[#0B1B36] tracking-tight">My Agent Profile</h1>
        <p className="text-sm text-slate-600 mt-1">
          These public contact details appear on your published property pages alongside the
          WhatsApp inquiry button.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
          <span>Profile updated and synced to your public agent contact card.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
        {/* Avatar Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-100">
          <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#0B1B36] text-emerald-300 flex items-center justify-center text-xl font-bold shrink-0">
            {photoURL ? (
              <SafeImage src={photoURL} alt={displayName || 'Agent avatar'} className="w-full h-full object-cover" />
            ) : (
              (displayName || 'PN').slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#0B1B36]">Profile Photograph</p>
            <p className="text-xs text-slate-500">JPEG, PNG, or WebP up to 5 MB.</p>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1B36] bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                {avatarProgress !== null ? `Uploading ${avatarProgress}%...` : 'Upload Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
              {photoURL && (
                <button
                  type="button"
                  onClick={() => setPhotoURL('')}
                  className="text-xs text-slate-500 hover:text-red-600"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Full Name *
            </label>
            <input
              id="prof-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.displayNameMax}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-agency" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Agency / Brokerage Name
            </label>
            <input
              id="prof-agency"
              type="text"
              maxLength={FIELD_LIMITS.agencyNameMax}
              value={agencyName}
              onChange={(e) => setAgencyName(e.target.value)}
              placeholder="e.g. Crestline Realty Advisors"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Direct Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98200 12345"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-wa" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              WhatsApp Number (for Click-to-Chat)
            </label>
            <input
              id="prof-wa"
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+91 98200 12345"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
            {previewWaValid && (
              <p className="text-[11px] font-mono text-[#059669] mt-1">
                Verified WhatsApp endpoint: wa.me/{previewWaDigits}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="prof-city" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              Operating City
            </label>
            <input
              id="prof-city"
              type="text"
              maxLength={FIELD_LIMITS.cityMax}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Thane / Mumbai"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="prof-rera" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
              RERA / License Number
            </label>
            <input
              id="prof-rera"
              type="text"
              maxLength={FIELD_LIMITS.licenseMax}
              value={licenseNumber}
              onChange={(e) => setLicenseNumber(e.target.value)}
              placeholder="A51700012345"
              className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="prof-bio" className="block text-sm font-medium text-[#0B1B36] mb-1.5">
            Short Advisor Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            maxLength={FIELD_LIMITS.bioMax}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Specializing in residential luxury apartments and commercial leases across Thane West and Powai."
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:border-[#059669] focus:outline-none"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving || avatarProgress !== null}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving Profile...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
