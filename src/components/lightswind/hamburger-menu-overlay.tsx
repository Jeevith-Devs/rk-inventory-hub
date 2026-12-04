"use client";
import React, { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Menu, X } from "lucide-react";

export interface MenuItem {
  label: string;
  href?: string;
  onClick?: () => void;
  icon?: React.ReactNode;
  isActive?: boolean;
}

export interface HamburgerMenuOverlayProps {
  /** Array of menu items */
  items?: MenuItem[];
  /** Custom content rendered inside the overlay instead of items list */
  children?: React.ReactNode;
  /** Controlled open state */
  open?: boolean;
  /** Controlled open state change callback */
  onOpenChange?: (open: boolean) => void;
  /** Hide the floating trigger button when menu is closed (useful when using an external trigger) */
  hideClosedButton?: boolean;
  /** Completely hide the built-in button (when both open & close buttons are rendered externally) */
  hideButton?: boolean;
  /** Button position from top */
  buttonTop?: string;
  /** Button position from left */
  buttonLeft?: string;
  /** Button position from right (overrides buttonLeft when provided) */
  buttonRight?: string;
  /** Button size */
  buttonSize?: "sm" | "md" | "lg";
  /** Button background color */
  buttonColor?: string;
  /** Overlay background color/gradient */
  overlayBackground?: string;
  /** Menu text color */
  textColor?: string;
  /** Menu font size */
  fontSize?: "sm" | "md" | "lg" | "xl" | "2xl";
  /** Font family */
  fontFamily?: string;
  /** Font weight */
  fontWeight?: "normal" | "medium" | "semibold" | "bold";
  /** Animation duration in seconds */
  animationDuration?: number;
  /** Stagger delay between menu items */
  staggerDelay?: number;
  /** Menu items alignment */
  menuAlignment?: "left" | "center" | "right";
  /** Custom class for container */
  className?: string;
  /** Custom class for button */
  buttonClassName?: string;
  /** Custom class for menu items */
  menuItemClassName?: string;
  /** Disable overlay close on item click */
  keepOpenOnItemClick?: boolean;
  /** Custom button content */
  customButton?: React.ReactNode;
  /** ARIA label for accessibility */
  ariaLabel?: string;
  /** Callback when menu opens */
  onOpen?: () => void;
  /** Callback when menu closes */
  onClose?: () => void;
  /** Menu items layout direction */
  menuDirection?: "vertical" | "horizontal";
  /** Enable blur backdrop */
  enableBlur?: boolean;
  /** Z-index for overlay */
  zIndex?: number;
}

export const HamburgerMenuOverlay: React.FC<HamburgerMenuOverlayProps> = ({
  items = [],
  children,
  open,
  onOpenChange,
  hideClosedButton = false,
  hideButton = false,
  buttonTop = "60px",
  buttonLeft = "60px",
  buttonRight,
  buttonSize = "md",
  buttonColor = "#6c8cff",
  overlayBackground = "#6c8cff",
  textColor = "#ffffff",
  fontSize = "md",
  fontFamily = '"Krona One", monospace',
  fontWeight = "bold",
  animationDuration = 1.5,
  staggerDelay = 0.1,
  menuAlignment = "left",
  className,
  buttonClassName,
  menuItemClassName,
  keepOpenOnItemClick = false,
  customButton,
  ariaLabel = "Navigation menu",
  onOpen,
  onClose,
  menuDirection = "vertical",
  enableBlur = false,
  zIndex = 1000,
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = (next: boolean) => {
    if (open === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };
  const navRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const buttonSizes = {
    sm: "w-10 h-10",
    md: "w-12 h-12",
    lg: "w-16 h-16",
  };

  const fontSizes = {
    sm: "text-2xl md:text-3xl",
    md: "text-3xl md:text-4xl",
    lg: "text-4xl md:text-5xl",
    xl: "text-5xl md:text-6xl",
    "2xl": "text-6xl md:text-7xl",
  };

  const toggleMenu = () => {
    const newState = !isOpen;
    setIsOpen(newState);

    if (newState) {
      onOpen?.();
    } else {
      onClose?.();
    }
  };

  const handleItemClick = (item: MenuItem) => {
    if (item.onClick) {
      item.onClick();
    }

    if (item.href && !item.onClick) {
      window.location.href = item.href;
    }

    if (!keepOpenOnItemClick) {
      setIsOpen(false);
      onClose?.();
    }
  };

  // Close menu on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  const clipOrigin = buttonRight
    ? `calc(100% - ${buttonRight}) ${buttonTop}`
    : `${buttonLeft} ${buttonTop}`;

  return (
    <div
      ref={containerRef}
      className={cn("fixed inset-0 pointer-events-none", className)}
      style={{ zIndex }}
    >
      <style>
        {`
          .hamburger-overlay-${zIndex} {
            position: fixed;
            inset: 0;
            width: 100%;
            height: 100dvh;
            display: flex;
            justify-content: center;
            align-items: center;
            background: ${overlayBackground};
            z-index: ${zIndex};
            clip-path: circle(0px at ${clipOrigin});
            transition: clip-path ${animationDuration}s cubic-bezier(0.25, 0.46, 0.45, 0.94);
            ${enableBlur ? "backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);" : ""}
          }
          
          .hamburger-overlay-${zIndex}.open {
            clip-path: circle(160% at ${clipOrigin});
          }
          
          .hamburger-button-${zIndex} {
            position: fixed;
            ${buttonRight ? `right: ${buttonRight}; transform: translate(50%, -50%);` : `left: ${buttonLeft}; transform: translate(-50%, -50%);`}
            top: ${buttonTop};
            border-radius: 9999px;
            z-index: ${zIndex + 2};
            background: ${buttonColor};
            cursor: pointer;
            transition: all 0.25s ease;
          }
          
          .hamburger-button-${zIndex}:hover {
            transform: ${buttonRight ? "translate(50%, -50%) scale(1.06)" : "translate(-50%, -50%) scale(1.06)"};
          }
          
          .hamburger-button-${zIndex}:focus-visible {
            outline: 2px solid ${textColor};
            outline-offset: 2px;
          }
          
          .menu-items-${zIndex} {
            ${menuDirection === "horizontal" ? "display: flex; flex-wrap: wrap; gap: 1rem;" : ""}
            ${menuAlignment === "center" ? "text-align: center;" : ""}
            ${menuAlignment === "right" ? "text-align: right;" : ""}
          }
          
          .menu-item-${zIndex} {
            position: relative;
            list-style: none;
            padding: 0.45rem 0.75rem;
            cursor: pointer;
            transform: translateY(14px);
            opacity: 0;
            transition: all 0.3s ease;
            font-family: ${fontFamily};
            font-weight: ${fontWeight};
            color: ${textColor};
            ${menuDirection === "horizontal" ? "display: inline-block; margin: 0 1rem;" : ""}
          }
          
          .menu-item-${zIndex}.visible {
            transform: translateY(0);
            opacity: 1;
          }
          
          .menu-item-${zIndex} span {
            opacity: 0.78;
            transition: opacity 0.2s ease, color 0.2s ease;
            display: flex;
            align-items: center;
            gap: 0.75rem;
          }
          
          .menu-item-${zIndex}:hover span,
          .menu-item-${zIndex}.active span {
            opacity: 1;
          }
          
          .menu-item-${zIndex}:focus-visible {
            outline: 2px solid ${textColor};
            outline-offset: 2px;
            border-radius: 8px;
          }
          
          /* Mobile responsiveness */
          @media (max-width: 768px) {
            .menu-items-${zIndex} {
              padding: 1rem 1.25rem;
              max-height: calc(100dvh - 6rem);
              overflow-y: auto;
            }
          }
          
          @media (max-width: 480px) {
            .menu-items-${zIndex} {
              ${menuDirection === "horizontal" ? "flex-direction: column; gap: 0;" : ""}
            }
            
            .menu-item-${zIndex} {
              ${menuDirection === "horizontal" ? "display: block; margin: 0;" : ""}
            }
          }
        `}
      </style>

      {/* Navigation Overlay */}
      <div
        ref={navRef}
        className={cn(
          `flex flex-col items-center justify-center h-full hamburger-overlay-${zIndex}`,
          isOpen ? "open pointer-events-auto" : "pointer-events-none"
        )}
        aria-hidden={!isOpen}
      >
        {children ? (
          <div className="w-full h-full">{children}</div>
        ) : (
          <ul
            className={cn(
              `mt-14 w-full max-w-sm menu-items-${zIndex} no-scrollbar`,
              menuDirection === "horizontal" && "flex flex-wrap "
            )}
          >
            {items.map((item, index) => (
              <li
                key={index}
                className={cn(
                  `menu-item-${zIndex} rounded-xl transition-colors`,
                  fontSizes[fontSize],
                  isOpen && "visible",
                  item.isActive && "active bg-[#0187DE]/20 border border-[#0187DE]/40 text-white",
                  !item.isActive && "hover:bg-white/5",
                  menuItemClassName
                )}
                style={{
                  transitionDelay: isOpen ? `${index * staggerDelay}s` : "0s",
                }}
                onClick={() => handleItemClick(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleItemClick(item);
                  }
                }}
                tabIndex={isOpen ? 0 : -1}
                role="button"
                aria-label={`Navigate to ${item.label}`}
              >
                <span>
                  {item.icon && <span className="menu-icon text-[#0187DE]">{item.icon}</span>}
                  <span>{item.label}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Hamburger Button */}
      {!hideButton && (!hideClosedButton || isOpen) && (
      <button
        type="button"
        className={cn(
          `hamburger-button-${zIndex} pointer-events-auto`,
          buttonSizes[buttonSize],
          buttonClassName
        )}
        onClick={toggleMenu}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        aria-controls="navigation-menu"
      >
        {customButton || (
          <div className="relative w-full h-full flex items-center justify-center">
            <Menu
              className={cn(
                "absolute transition-all duration-300",
                isOpen
                  ? "opacity-0 rotate-45 scale-0"
                  : "opacity-100 rotate-0 scale-100"
              )}
              size={buttonSize === "sm" ? 16 : buttonSize === "md" ? 20 : 24}
              color={textColor}
            />
            <X
              className={cn(
                "absolute transition-all duration-300",
                isOpen
                  ? "opacity-100 rotate-0 scale-100"
                  : "opacity-0 -rotate-45 scale-0"
              )}
              size={buttonSize === "sm" ? 16 : buttonSize === "md" ? 20 : 24}
              color={textColor}
            />
          </div>
        )}
      </button>
      )}
    </div>
  );
};

export default HamburgerMenuOverlay;
