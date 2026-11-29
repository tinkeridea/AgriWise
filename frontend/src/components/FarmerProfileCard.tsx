"use client";

import { useEffect, useState } from "react";
import {
  createFarmer,
  updateFarmer,
  type FarmerProfile,
  type PreferredLanguage,
} from "@/lib/api";

interface FarmerProfileCardProps {
  farmers: FarmerProfile[];
  activeFarmer: FarmerProfile | null;
  loading: boolean;
  error: string | null;
  onSelectFarmer: (farmer: FarmerProfile) => void;
  onFarmerSaved: (farmer: FarmerProfile, isNew: boolean) => void;
}

const LANGUAGES: PreferredLanguage[] = ["Hindi", "Hinglish", "English"];

export default function FarmerProfileCard({
  farmers,
  activeFarmer,
  loading,
  error,
  onSelectFarmer,
  onFarmerSaved,
}: FarmerProfileCardProps) {
  const [mode, setMode] = useState<"view" | "edit" | "create">("view");
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<PreferredLanguage>("Hinglish");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
    try {
      if (mode === "create") {
        const created = await createFarmer({
          name,
          preferred_language: language,
          location: location.trim() || null,
        });
        onFarmerSaved(created, true);
        setMode("view");
      } else if (mode === "edit" && activeFarmer) {
        const updated = await updateFarmer(activeFarmer.id, {
          name,
          preferred_language: language,
          location: location.trim() || null,
        });
        onFarmerSaved(updated, false);
        setMode("view");
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save farmer profile."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="agri-surface-sage rounded-3xl p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-warm-100 pb-4">
        <div>
          <h2 className="text-base font-semibold text-forest-900">
            Farmer Profile
          </h2>
          <p className="text-xs text-forest-700">
            Manage active farmer account, preferred language, and location.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {farmers.length > 0 && (
            <select
              aria-label="Select farmer profile"
              value={activeFarmer?.id ?? ""}
              onChange={(e) => {
                const found = farmers.find((f) => f.id === e.target.value);
                if (found) {
                  setMode("view");
                  onSelectFarmer(found);
                }
              }}
              className="rounded-lg border border-warm-200 bg-warm-50 px-3 py-1.5 text-xs font-medium text-forest-900"
            >
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} {f.is_demo ? "(Demo)" : ""}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={!activeFarmer}
            onClick={() => setMode(mode === "edit" ? "view" : "edit")}
            className="rounded-lg border border-warm-200 bg-warm-50 px-3 py-1.5 text-xs font-medium text-forest-900 hover:bg-warm-100 disabled:opacity-50"
          >
            {mode === "edit" ? "Cancel" : "Edit Profile"}
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === "create" ? "view" : "create")}
            className="rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-warm-50 hover:bg-forest-800"
          >
            {mode === "create" ? "Cancel" : "New Farmer"}
          </button>
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg bg-warm-100 px-3 py-2 text-xs text-forest-900">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-4 text-xs text-forest-700">
          Loading farmer profile...
        </p>
      ) : mode === "view" && activeFarmer ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <div className="agri-earth-inset rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
              Farmer Name
            </p>
            <p className="mt-1 text-sm font-semibold text-forest-900">
              {activeFarmer.name}
            </p>
          </div>
          <div className="agri-earth-inset rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
              Preferred Language
            </p>
            <p className="mt-1 text-sm font-semibold text-forest-900">
              {activeFarmer.preferred_language}
            </p>
          </div>
          <div className="agri-earth-inset rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
              Location
            </p>
            <p className="mt-1 text-sm font-semibold text-forest-900">
              {activeFarmer.location ?? "Not specified"}
            </p>
          </div>
          <div className="agri-earth-inset rounded-xl p-4">
            <p className="text-[11px] font-medium uppercase tracking-wide text-forest-700">
              Account Type
            </p>
            <p className="mt-1">
              <span
                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  activeFarmer.is_demo
                    ? "bg-limeaccent-400 text-forest-950"
                    : "bg-forest-100 text-forest-800"
                }`}
              >
                {activeFarmer.is_demo ? "Demo Account" : "Registered Farmer"}
              </span>
            </p>
          </div>
        </div>
      ) : mode !== "view" ? (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-forest-800">
                Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                className="mt-1 w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-forest-800">
                Preferred Language *
              </label>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as PreferredLanguage)
                }
                className="mt-1 w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-forest-800">
                Location (Optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Karnal, Haryana"
                className="mt-1 w-full rounded-lg border border-warm-200 bg-warm-50 px-3 py-2 text-sm text-forest-900 focus:border-forest-700 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode("view")}
              className="rounded-lg border border-warm-200 px-3.5 py-2 text-xs font-medium text-forest-800 hover:bg-warm-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-forest-900 px-4 py-2 text-xs font-semibold text-warm-50 hover:bg-forest-800 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : mode === "create"
                  ? "Create Farmer"
                  : "Save Profile"}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
