import React from 'react';
import {
  Check,
  Crown,
  FileText,
  HelpCircle,
  MapPin,
  Sparkles,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react';
import { useSubscription } from '../../hooks/useSubscription';
import { Badge, Button } from '../ui/Primitives';

export function SubscriptionModal() {
  const { isPremium, isModalOpen, closeModal, activatePremium, cancelPremium } = useSubscription();

  if (!isModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
    >
      <div className="relative w-full max-w-3xl rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-8 overflow-hidden max-h-[90vh] overflow-y-auto">
        {/* Glow Header Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-gradient-to-br from-amber-400/20 via-blue-500/15 to-violet-500/20 blur-3xl dark:from-amber-400/10 dark:via-blue-500/10 dark:to-violet-500/10"
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-2xl">
                  SUMIND-IQ Premier Subscription
                </h2>
                <Badge variant={isPremium ? 'emerald' : 'amber'}>
                  {isPremium ? 'ACTIVE TIER' : 'SPECIAL PASS'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-sm">
                Unlock bulk document ingestion, interactive AI quizzes, and operational process roadmaps.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl border border-slate-200 p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:border-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Plan Comparison Grid */}
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {/* Free Standard Tier */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-950/50">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Standard Workspace
                </h3>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Default
                </span>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                ₹0 <span className="text-xs font-normal text-slate-500">/ forever</span>
              </p>
              <ul className="mt-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  Single document upload (1 file at a time)
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  Standard RAG search & chat assistant
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  Clickable page & slide citations
                </li>
                <li className="flex items-center gap-2.5 text-slate-400 dark:text-slate-600">
                  <X className="h-4 w-4 text-slate-400 shrink-0" />
                  No bulk multi-upload
                </li>
                <li className="flex items-center gap-2.5 text-slate-400 dark:text-slate-600">
                  <X className="h-4 w-4 text-slate-400 shrink-0" />
                  No AI document quiz generation
                </li>
                <li className="flex items-center gap-2.5 text-slate-400 dark:text-slate-600">
                  <X className="h-4 w-4 text-slate-400 shrink-0" />
                  No execution roadmaps
                </li>
              </ul>
            </div>
            {!isPremium ? (
              <Button variant="secondary" size="md" className="mt-6 w-full" disabled>
                Current Active Plan
              </Button>
            ) : (
              <Button
                variant="outline"
                size="md"
                className="mt-6 w-full text-slate-600"
                onClick={cancelPremium}
              >
                Downgrade to Standard
              </Button>
            )}
          </div>

          {/* Premier Tier Card */}
          <div className="relative flex flex-col justify-between rounded-2xl border-2 border-amber-500/80 bg-gradient-to-b from-amber-50/50 via-white to-orange-50/30 p-5 shadow-xl shadow-amber-500/10 dark:border-amber-500/60 dark:from-amber-950/20 dark:via-slate-900 dark:to-slate-900">
            <div className="absolute -top-3 right-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-0.5 text-[11px] font-bold text-white shadow-sm">
                <Sparkles className="h-3 w-3" /> PREMIER TIER
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-amber-900 dark:text-amber-200">
                  Premier Pro Suite
                </h3>
              </div>
              <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                ₹1,999 <span className="text-xs font-normal text-slate-500">/ month (or Free Demo)</span>
              </p>
              <ul className="mt-5 space-y-3 text-xs text-slate-700 dark:text-slate-200">
                <li className="flex items-center gap-2.5 font-medium">
                  <UploadCloud className="h-4 w-4 text-amber-600 shrink-0" />
                  <strong>Bulk Multi-File Upload</strong> (Drop up to 20 files in 1 click)
                </li>
                <li className="flex items-center gap-2.5 font-medium">
                  <HelpCircle className="h-4 w-4 text-amber-600 shrink-0" />
                  <strong>AI Document Quiz Generator</strong> (Instant MCQs with source citations)
                </li>
                <li className="flex items-center gap-2.5 font-medium">
                  <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
                  <strong>AI Execution Roadmaps</strong> (Step-by-step milestones & timelines)
                </li>
                <li className="flex items-center gap-2.5 font-medium">
                  <Zap className="h-4 w-4 text-amber-600 shrink-0" />
                  <strong>Full Summary & Process Flowcharts</strong> ("Kya Hai & Kaise Karna Hai")
                </li>
                <li className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  Priority vector indexing & 384-dim semantic search
                </li>
              </ul>
            </div>

            {isPremium ? (
              <div className="mt-6 flex flex-col gap-2">
                <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-100/90 dark:bg-emerald-950/60 p-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <Check className="h-4 w-4" /> Premier Subscription Active!
                </div>
                <Button variant="outline" size="sm" onClick={closeModal}>
                  Close & Use Features
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="md"
                onClick={activatePremium}
                className="mt-6 w-full bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white shadow-lg shadow-amber-600/25 hover:from-amber-700 hover:to-orange-700"
              >
                <Crown className="h-4 w-4" />
                Activate Free Premier Pass
              </Button>
            )}
          </div>
        </div>

        {/* Footer Note */}
        <div className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          💡 Demo Mode Active: You can activate or toggle the Premier Pass instantly to test all features.
        </div>
      </div>
    </div>
  );
}
