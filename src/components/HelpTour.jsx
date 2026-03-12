import { useState, useEffect, useCallback, useRef, useImperativeHandle, forwardRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { X, ChevronRight, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

export const HelpTour = forwardRef(function HelpTour({ steps, isOpen, onClose, onOpen }, ref) {
  const [currentStep, setCurrentStep] = useState(0);
  const [position, setPosition] = useState(null);
  const [targetRect, setTargetRect] = useState(null);
  const calloutRef = useRef(null);

  const step = steps[currentStep];

  const api = {
    open: () => onOpen?.(),
    close: () => onClose?.(),
    nextStep: () => {
      if (currentStep < steps.length - 1) setCurrentStep(prev => prev + 1);
      else onClose?.();
    },
    prevStep: () => {
      if (currentStep > 0) setCurrentStep(prev => prev - 1);
    },
    goToStep: (idx) => {
      if (idx >= 0 && idx < steps.length) setCurrentStep(idx);
    },
    isOpen: () => isOpen,
    getCurrentStep: () => currentStep,
    getStepCount: () => steps.length,
  };

  useImperativeHandle(ref, () => api, [isOpen, currentStep, steps.length]);

  useEffect(() => {
    window.__helpTour = {
      open: () => onOpen?.(),
      close: () => onClose?.(),
      nextStep: () => {
        setCurrentStep(prev => {
          const next = prev + 1;
          if (next >= steps.length) { onClose?.(); return prev; }
          return next;
        });
      },
      prevStep: () => setCurrentStep(prev => Math.max(0, prev - 1)),
      goToStep: (idx) => {
        if (idx >= 0 && idx < steps.length) setCurrentStep(idx);
      },
      isOpen: () => isOpen,
      getCurrentStep: () => currentStep,
      getStepCount: () => steps.length,
    };
    return () => { delete window.__helpTour; };
  }, [isOpen, currentStep, steps.length, onOpen, onClose]);

  const computeLayout = useCallback((target) => {
    const rect = target.getBoundingClientRect();
    setTargetRect(rect);

    const calloutWidth = 320;
    const calloutHeight = 180;
    const padding = 16;
    const arrowSize = 12;

    let top = 0;
    let left = 0;
    let arrowPosition = 'top';
    let arrowOffset = 50;

    const preferredPosition = step?.position || 'auto';

    const spaceAbove = rect.top;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceLeft = rect.left;
    const spaceRight = window.innerWidth - rect.right;

    let bestPosition = preferredPosition;
    if (preferredPosition === 'auto') {
      const spaces = [
        { pos: 'bottom', space: spaceBelow },
        { pos: 'top', space: spaceAbove },
        { pos: 'right', space: spaceRight },
        { pos: 'left', space: spaceLeft },
      ];
      spaces.sort((a, b) => b.space - a.space);
      bestPosition = spaces[0].pos;
    }

    switch (bestPosition) {
      case 'bottom':
        top = rect.bottom + padding + arrowSize;
        left = rect.left + rect.width / 2 - calloutWidth / 2;
        arrowPosition = 'top';
        break;
      case 'top':
        top = rect.top - calloutHeight - padding - arrowSize;
        left = rect.left + rect.width / 2 - calloutWidth / 2;
        arrowPosition = 'bottom';
        break;
      case 'right':
        top = rect.top + rect.height / 2 - calloutHeight / 2;
        left = rect.right + padding + arrowSize;
        arrowPosition = 'left';
        break;
      case 'left':
        top = rect.top + rect.height / 2 - calloutHeight / 2;
        left = rect.left - calloutWidth - padding - arrowSize;
        arrowPosition = 'right';
        break;
    }

    const minLeft = padding;
    const maxLeft = window.innerWidth - calloutWidth - padding;
    const minTop = padding;
    const maxTop = window.innerHeight - calloutHeight - padding;

    if (left < minLeft) {
      const diff = minLeft - left;
      arrowOffset = Math.max(20, 50 - (diff / calloutWidth) * 50);
      left = minLeft;
    } else if (left > maxLeft) {
      const diff = left - maxLeft;
      arrowOffset = Math.min(80, 50 + (diff / calloutWidth) * 50);
      left = maxLeft;
    }

    top = Math.max(minTop, Math.min(maxTop, top));

    setPosition({ top, left, arrowPosition, arrowOffset });
  }, [step]);

  const scrollTimerRef = useRef(null);

  const calculatePosition = useCallback(() => {
    if (!step) return;

    const target = document.querySelector(step.target);
    if (!target) {
      setPosition({
        top: window.innerHeight / 2 - 100,
        left: window.innerWidth / 2 - 150,
        arrowPosition: 'top',
        arrowOffset: 50,
      });
      setTargetRect(null);
      return;
    }

    const rect = target.getBoundingClientRect();
    const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;

    if (inView) {
      computeLayout(target);
      return;
    }

    // Scroll the target into view smoothly, then measure once it settles
    target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });

    // Poll until the element stops moving (scroll finished)
    let lastTop = rect.top;
    let settled = 0;
    clearInterval(scrollTimerRef.current);
    scrollTimerRef.current = setInterval(() => {
      const r = target.getBoundingClientRect();
      if (Math.abs(r.top - lastTop) < 1) {
        settled++;
        if (settled >= 3) {
          clearInterval(scrollTimerRef.current);
          computeLayout(target);
        }
      } else {
        settled = 0;
        // Update spotlight position while scrolling for a smooth feel
        setTargetRect(r);
      }
      lastTop = r.top;
    }, 50);
  }, [step, computeLayout]);

  useEffect(() => {
    if (!isOpen) {
      setCurrentStep(0);
      setPosition(null);
      setTargetRect(null);
      clearInterval(scrollTimerRef.current);
      return;
    }

    if (step?.onBeforeStep) {
      step.onBeforeStep();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          calculatePosition();
        });
      });
    } else {
      calculatePosition();
    }

    const handleResize = () => {
      clearInterval(scrollTimerRef.current);
      calculatePosition();
    };

    // On manual scroll just update the rect positions (lightweight)
    const handleScroll = () => {
      if (!step) return;
      const target = document.querySelector(step.target);
      if (target) computeLayout(target);
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);

    return () => {
      clearInterval(scrollTimerRef.current);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen, currentStep, calculatePosition, computeLayout, step]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  if (!isOpen || !position) return null;

  const arrowStyles = {
    top: 'bottom-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-t-transparent border-b-primary',
    bottom: 'top-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-b-transparent border-t-primary',
    left: 'right-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-l-transparent border-r-primary',
    right: 'left-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-r-transparent border-l-primary',
  };

  const spotlightPadding = 8;
  const spotlight = targetRect ? {
    top: Math.max(0, targetRect.top - spotlightPadding),
    left: Math.max(0, targetRect.left - spotlightPadding),
    right: Math.min(window.innerWidth, targetRect.right + spotlightPadding),
    bottom: Math.min(window.innerHeight, targetRect.bottom + spotlightPadding),
  } : null;

  return createPortal(
    <>
      {spotlight ? (
        <>
          <div
            className="fixed z-[9998] bg-black/30 backdrop-blur-[2px]"
            style={{ top: 0, left: 0, right: 0, height: spotlight.top }}
            onClick={handleOverlayClick}
          />
          <div
            className="fixed z-[9998] bg-black/30 backdrop-blur-[2px]"
            style={{ top: spotlight.bottom, left: 0, right: 0, bottom: 0 }}
            onClick={handleOverlayClick}
          />
          <div
            className="fixed z-[9998] bg-black/30 backdrop-blur-[2px]"
            style={{ top: spotlight.top, left: 0, width: spotlight.left, height: spotlight.bottom - spotlight.top }}
            onClick={handleOverlayClick}
          />
          <div
            className="fixed z-[9998] bg-black/30 backdrop-blur-[2px]"
            style={{ top: spotlight.top, left: spotlight.right, right: 0, height: spotlight.bottom - spotlight.top }}
            onClick={handleOverlayClick}
          />
        </>
      ) : (
        <div
          className="fixed inset-0 z-[9998] bg-black/30 backdrop-blur-[2px]"
          onClick={handleOverlayClick}
        />
      )}

      {targetRect && (
        <div
          className="fixed z-[9999] rounded-lg ring-4 ring-primary/60 pointer-events-none transition-all duration-300"
          style={{
            top: targetRect.top - spotlightPadding,
            left: targetRect.left - spotlightPadding,
            width: targetRect.width + spotlightPadding * 2,
            height: targetRect.height + spotlightPadding * 2,
          }}
        />
      )}

      <div
        ref={calloutRef}
        className="fixed z-[10000] w-[320px] transition-all duration-300"
        style={{ top: position.top, left: position.left }}
      >
        <div className="relative bg-primary text-primary-foreground rounded-xl shadow-2xl p-5">
          <div
            className={cn('absolute w-0 h-0 border-[12px]', arrowStyles[position.arrowPosition])}
            style={{
              [position.arrowPosition === 'top' || position.arrowPosition === 'bottom' ? 'left' : 'top']:
                `${position.arrowOffset}%`,
            }}
          />

          <button
            onClick={onClose}
            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-background text-foreground shadow-md flex items-center justify-center hover:bg-muted transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>

          <div className="space-y-2">
            <h3 className="font-bold text-base leading-tight">{step.title}</h3>
            <p className="text-sm opacity-90 leading-relaxed">{step.content}</p>
          </div>

          <div className="flex items-center justify-between mt-4 pt-3 border-t border-primary-foreground/20">
            <span className="text-xs opacity-70">
              {currentStep + 1} of {steps.length}
            </span>
            <div className="flex gap-2">
              {currentStep > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handlePrev}
                  className="h-7 px-2 text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/20"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              )}
              <Button
                size="sm"
                onClick={handleNext}
                className="h-7 px-3 bg-background text-foreground hover:bg-background/90"
              >
                {currentStep === steps.length - 1 ? 'Done' : 'Next'}
                {currentStep < steps.length - 1 && <ChevronRight className="h-4 w-4 ml-1" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
});
