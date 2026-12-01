import React, { createContext, useContext, useEffect, useState } from 'react';
import { useToast } from './useToast';

interface SubscriptionContextValue {
  isPremium: boolean;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  activatePremium: () => void;
  cancelPremium: () => void;
  togglePremium: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | undefined>(undefined);

const PREMIUM_STORAGE_KEY = 'sumindiq_premier_tier';

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [isPremium, setIsPremium] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PREMIUM_STORAGE_KEY);
      return saved === 'true';
    } catch {
      return false;
    }
  });

  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PREMIUM_STORAGE_KEY, String(isPremium));
    } catch {
      // ignore
    }
  }, [isPremium]);

  const openModal = () => setIsModalOpen(true);
  const closeModal = () => setIsModalOpen(false);

  const activatePremium = () => {
    setIsPremium(true);
    setIsModalOpen(false);
    toast({
      title: '👑 SUMIND-IQ Premier Tier Activated!',
      description: 'You now have access to Bulk Multi-Upload, AI File Quizzes, and Step-by-Step Roadmaps.',
      variant: 'success',
    });
  };

  const cancelPremium = () => {
    setIsPremium(false);
    setIsModalOpen(false);
    toast({
      title: 'Switched to Standard Tier',
      description: 'You are now on the standard knowledge workspace tier.',
      variant: 'info',
    });
  };

  const togglePremium = () => {
    if (isPremium) {
      cancelPremium();
    } else {
      activatePremium();
    }
  };

  return (
    <SubscriptionContext.Provider
      value={{
        isPremium,
        isModalOpen,
        openModal,
        closeModal,
        activatePremium,
        cancelPremium,
        togglePremium,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

const defaultSubscriptionContext: SubscriptionContextValue = {
  isPremium: false,
  isModalOpen: false,
  openModal: () => {},
  closeModal: () => {},
  activatePremium: () => {},
  cancelPremium: () => {},
  togglePremium: () => {},
};

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  return ctx || defaultSubscriptionContext;
}
