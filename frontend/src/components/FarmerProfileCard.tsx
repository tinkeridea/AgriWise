"use client";

import { useEffect, useState } from "react";
import {
  createFarmer,
  updateFarmer,
  type FarmerProfile,
  type PreferredLanguage,
} from "@/lib/api";
import {
  getLanguageDisplayLabel,
  getProfileCopy,
  PREFERRED_LANGUAGE_ENUM_VALUES,
} from "@/lib/stage4Localization";

interface FarmerProfileCardProps {
  farmers: FarmerProfile[];
  activeFarmer: FarmerProfile | null;
  loading: boolean;
  error: string | null;
  onSelectFarmer: (farmer: FarmerProfile) => void;
  onFarmerSaved: (farmer: FarmerProfile, isNew: boolean) => void;
}

export default function FarmerProfileCard({
  farmers,
  activeFarmer,
  loading,
  error,
  onSelectFarmer,
  onFarmerSaved,
}: FarmerProfileCardProps) {
  const activeLanguage = activeFarmer?.preferred_language;
  const copy = getProfileCopy(activeLanguage);

  const [mode, setMode] = useState<"view" | "edit" | "create">("view");
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<PreferredLanguage>("Hinglish");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (mode === "edit" && activeFarmer) {
      setName(activeFarmer.name);
      setLanguage(activeFarmer.preferred_language);
      setLocation(activeFarmer.location ?? "");
    } else if (mode === "create") {
      setName("");
      setLanguage("Hindi");
      setLocation("");
    }
    setFormError(null);
  }, [mode, activeFarmer]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setSuccessMessage(null);
    try {
      if (mode === "create") {
        const created = await createFarmer({
          name,
          preferred_language: language,
          location: location.trim() || null,
        });
        onFarmerSaved(created, true);
        setMode("view");
        setSuccessMessage(getProfileCopy(created.preferred_language).createSuccessMessage);
      } else if (mode === "edit" && activeFarmer) {
        const updated = await updateFarmer(activeFarmer.id, {
          name,
          preferred_language: language,
          location: location.trim() || null,
        });
        onFarmerSaved(updated, false);
        setMode("view");
        setSuccessMessage(getProfileCopy(updated.preferred_language).saveSuccessMessage);
      }
    } catch (err) {
      setFormError(
        err instanceof Error && err.message ? err.message : copy.saveErrorFallback
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 overflow-x-hidden">
      {/* Main Personal Profile Section */}
      <section className="agri-surface-sage overflow-x-hidden rounded-3xl p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-forest-950">{copy.title}</h2>
            <p className="mt-0.5 text-xs text-forest-700">{copy.subtitle}</p>
          </div>

          <button
            type="button"
            disabled={!activeFarmer}
            onClick={() => {
              setSuccessMessage(null);
              setMode(mode === "edit" ? "view" : "edit");
            }}
            className="min-h-[44px] rounded-xl border border-warm-200 bg-warm-50 px-4 py-2 text-xs font-semibold text-forest-900 hover:bg-warm-100 disabled:opacity-50"
          >
            {mode === "edit" ? copy.cancelButton : copy.editProfileButton}
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-lg bg-warm-100 px-3 py-2 text-xs text-forest-900">
            {error}
          </p>
        )}

        {successMessage && (
          <div className="mt-3 rounded-xl border border-forest-300 bg-forest-50 px-4 py-2.5 text-xs font-medium text-forest-900">
            {successMessage}
          </div>
        )}

        {loading ? (
          <p className="mt-4 text-xs text-forest-700">{copy.loadingProfile}</p>
        ) : mode === "view" && activeFarmer ? (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  {copy.farmerNameLabel}
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-forest-900">
                  {activeFarmer.name}
                </p>
              </div>
              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  {copy.preferredLanguageLabel}
                </p>
                <p className="mt-1 text-sm font-semibold text-forest-900">
                  {getLanguageDisplayLabel(activeFarmer.preferred_language)}
                </p>
              </div>
              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  {copy.locationLabel}
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-forest-900">
                  {activeFarmer.location ?? copy.locationNotSpecified}
                </p>
              </div>
              <div className="agri-earth-inset min-w-0 rounded-xl p-4">
                <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
                  {copy.accountTypeLabel}
                </p>
                <p className="mt-1">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      activeFarmer.is_demo
                        ? "bg-limeaccent-400 text-forest-950"
                        : "bg-forest-100 text-forest-800"
                    }`}
                  >
                    {activeFarmer.is_demo
                      ? copy.demoAccountBadge
                      : copy.registeredFarmerBadge}
                  </span>
                </p>
              </div>
            </div>

            {activeFarmer.is_demo && (
              <div className="rounded-xl border border-limeaccent-500/50 bg-limeaccent-100/60 px-4 py-3 text-xs font-medium text-forest-950">
                {copy.demoAccountNotice}
              </div>
            )}
          </div>
        ) : mode === "edit" ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.nameInputLabel}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.languageInputLabel}
                </label>
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as PreferredLanguage)
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                >
                  {PREFERRED_LANGUAGE_ENUM_VALUES.map((lang) => (
                    <option key={lang} value={lang}>
                      {getLanguageDisplayLabel(lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.locationInputLabel}
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={copy.locationPlaceholder}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setMode("view")}
                className="min-h-[44px] rounded-xl border border-warm-200 bg-white px-4 py-2 text-xs font-medium text-forest-800 hover:bg-warm-50"
              >
                {copy.cancelButton}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-60"
              >
                {saving ? copy.savingButton : copy.saveProfileButton}
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* Separate Account Switching & New Farmer Section */}
      <section className="agri-surface-ivory overflow-x-hidden rounded-3xl p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-forest-950">
              {copy.accountSectionTitle}
            </h3>
            <p className="mt-0.5 text-xs text-forest-700">
              {copy.accountSectionSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setSuccessMessage(null);
              setMode(mode === "create" ? "view" : "create");
            }}
            className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800"
          >
            {mode === "create" ? copy.cancelButton : copy.newFarmerButton}
          </button>
        </div>

        {farmers.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label
              htmlFor="farmer-account-select"
              className="text-xs font-semibold text-forest-800"
            >
              {copy.switchFarmerLabel}
            </label>
            <select
              id="farmer-account-select"
              aria-label={copy.switchFarmerLabel}
              value={activeFarmer?.id ?? ""}
              onChange={(e) => {
                const found = farmers.find((f) => f.id === e.target.value);
                if (found) {
                  setSuccessMessage(null);
                  setMode("view");
                  onSelectFarmer(found);
                }
              }}
              className="min-h-[44px] w-full max-w-full rounded-xl border border-warm-200 bg-warm-50 px-3 py-2 text-xs font-medium text-forest-900 sm:w-auto"
            >
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} {f.is_demo ? copy.demoTag : ""}
                </option>
              ))}
            </select>
          </div>
        )}

        {mode === "create" && (
          <form
            onSubmit={handleSubmit}
            className="mt-5 space-y-4 rounded-2xl border border-warm-200 bg-warm-50 p-4 sm:p-5"
          >
            <h4 className="text-sm font-semibold text-forest-900">
              {copy.createFormTitle}
            </h4>
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.nameInputLabel}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.languageInputLabel}
                </label>
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as PreferredLanguage)
                  }
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                >
                  {PREFERRED_LANGUAGE_ENUM_VALUES.map((lang) => (
                    <option key={lang} value={lang}>
                      {getLanguageDisplayLabel(lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-forest-800">
                  {copy.locationInputLabel}
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={copy.locationPlaceholder}
                  className="mt-1 min-h-[44px] w-full rounded-lg border border-warm-200 bg-white px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setMode("view")}
                className="min-h-[44px] rounded-xl border border-warm-200 bg-white px-4 py-2 text-xs font-medium text-forest-800 hover:bg-warm-100"
              >
                {copy.cancelButton}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-xl bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-60"
              >
                {saving ? copy.savingButton : copy.createFarmerSubmitButton}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
