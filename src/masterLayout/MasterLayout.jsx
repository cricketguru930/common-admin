"use client";
import React, { useEffect, useState } from "react";
import { Icon } from "@iconify/react/dist/iconify.js";
import { usePathname } from "next/navigation";
import ThemeToggleButton from "../helper/ThemeToggleButton";
import Link from "next/link";
import { useAuth } from "@/context/UserAuthContext";
import AppSwitcherDropdown from "@/components/AppSwitcherDropdown";
import CreditPointsHeaderWidget from "@/components/child/CreditPointsHeaderWidget";
import { Toaster } from "react-hot-toast";
import Lottie from "lottie-react";
import "daterangepicker/daterangepicker.css";
import { SIDEBAR_TABS, ADMIN_ONLY_TABS } from "@/lib/sidebarTabs";

// Cache animation data globally to prevent reloa   ding on page navigation
let cachedChatbotAnimation = null;
let animationLoadPromise = null;

const MasterLayout = ({ children }) => {
  let pathname = usePathname();
  let [sidebarActive, seSidebarActive] = useState(false);
  let [mobileMenu, setMobileMenu] = useState(false);
  const location = usePathname(); // Hook to get the current route
  const [chatbotAnimation, setChatbotAnimation] = useState(cachedChatbotAnimation);

  useEffect(() => {
    // Only fetch if not already cached
    if (cachedChatbotAnimation) {
      setChatbotAnimation(cachedChatbotAnimation);
      return;
    }

    // If already loading, wait for the existing promise
    if (animationLoadPromise) {
      animationLoadPromise.then((data) => {
        setChatbotAnimation(data);
      });
      return;
    }

    // Start loading animation
    animationLoadPromise = fetch("/assets/animations/live-chatbot.json")
      .then((res) => res.json())
      .then((data) => {
        cachedChatbotAnimation = data;
        setChatbotAnimation(data);
        return data;
      })
      .catch((err) => {
        console.error("Error loading Lottie animation:", err);
        animationLoadPromise = null;
      });
  }, []);

  const { logout, user, isAdmin, canAccessTab } = useAuth(); // Import the logout function from auth context

  // Visible tabs derived from the central registry, filtered by current role.
  const visibleTabs = SIDEBAR_TABS.filter((t) => canAccessTab(t.key));

  // Pull the inner user doc (works whether stored as { user, token } or flat user)
  const innerUser = user?.user || user;
  const roleLabel = innerUser?.userType === "subadmin" ? "Subadmin" : "Admin";

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleDropdownClick = (event) => {
      event.preventDefault();
      const clickedLink = event.currentTarget;
      const clickedDropdown = clickedLink.closest(".dropdown");

      if (!clickedDropdown) return;

      const isActive = clickedDropdown.classList.contains("open");

      // Close all dropdowns
      const allDropdowns = document.querySelectorAll(".sidebar-menu .dropdown");
      allDropdowns.forEach((dropdown) => {
        dropdown.classList.remove("open");
        const submenu = dropdown.querySelector(".sidebar-submenu");
        if (submenu) {
          submenu.style.maxHeight = "0px"; // Collapse submenu
        }
      });

      // Toggle the clicked dropdown
      if (!isActive) {
        clickedDropdown.classList.add("open");
        const submenu = clickedDropdown.querySelector(".sidebar-submenu");
        if (submenu) {
          submenu.style.maxHeight = `${submenu.scrollHeight}px`; // Expand submenu
        }
      }
    };

    // Attach click event listeners to all dropdown triggers
    const dropdownTriggers = document.querySelectorAll(
      ".sidebar-menu .dropdown > a, .sidebar-menu .dropdown > Link",
    );

    dropdownTriggers.forEach((trigger) => {
      trigger.addEventListener("click", handleDropdownClick);
    });

    const openActiveDropdown = () => {
      const allDropdowns = document.querySelectorAll(".sidebar-menu .dropdown");
      allDropdowns.forEach((dropdown) => {
        const submenuLinks = dropdown.querySelectorAll(".sidebar-submenu li a");
        submenuLinks.forEach((link) => {
          if (link.getAttribute("href") === location || link.getAttribute("to") === location) {
            dropdown.classList.add("open");
            const submenu = dropdown.querySelector(".sidebar-submenu");
            if (submenu) {
              submenu.style.maxHeight = `${submenu.scrollHeight}px`; // Expand submenu
            }
          }
        });
      });
    };

    // Open the submenu that contains the active route
    openActiveDropdown();

    // Cleanup event listeners on unmount
    return () => {
      dropdownTriggers.forEach((trigger) => {
        trigger.removeEventListener("click", handleDropdownClick);
      });
    };
  }, [location.pathname]);

  let sidebarControl = () => {
    seSidebarActive(!sidebarActive);
  };

  let mobileMenuControl = () => {
    setMobileMenu(!mobileMenu);
  };

  return (
    <section className={mobileMenu ? "overlay active" : "overlay "}>
      {/* Mobile backdrop - click to close sidebar */}
      {mobileMenu && <div className="sidebar-backdrop" onClick={mobileMenuControl} aria-hidden="true" />}
      {/* sidebar */}
      <aside className={sidebarActive ? "sidebar active " : mobileMenu ? "sidebar sidebar-open" : "sidebar"}>
        <button onClick={mobileMenuControl} type="button" className="sidebar-close-btn">
          <Icon icon="radix-icons:cross-2" />
        </button>
        <div className="sidebar-logo-wrap">
          <Link href="/" className="sidebar-logo">
            <div className="sidebar-logo__full d-flex align-items-center justify-content-center gap-3 w-100">
              {chatbotAnimation && (
                <div className="sidebar-logo-lottie-full">
                  <Lottie animationData={chatbotAnimation} loop={true} />
                </div>
              )}
              <span className="sidebar-logo-text-full">Admin</span>
            </div>
            <div className="sidebar-logo__short d-flex align-items-center justify-content-center w-100">
              {chatbotAnimation && (
                <div className="sidebar-logo-lottie-short">
                  <Lottie animationData={chatbotAnimation} loop={true} />
                </div>
              )}
            </div>
          </Link>
        </div>
        <div className="sidebar-menu-area">
          <ul className="sidebar-menu" id="sidebar-menu">
            {visibleTabs.map((tab) => (
              <li key={tab.key}>
                <Link href={tab.href} className={pathname === tab.href ? "active-page" : ""}>
                  <Icon icon={tab.icon} className="menu-icon" />
                  <span>{tab.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className={sidebarActive ? "dashboard-main active" : "dashboard-main"}>
        <div className="navbar-header">
          <div className="row align-items-center justify-content-between g-2 g-md-3">
            <div className="col-auto flex-shrink-0">
              <div className="d-flex align-items-center gap-2 gap-md-3">
                <button type="button" className="sidebar-toggle" onClick={sidebarControl}>
                  {sidebarActive ? (
                    <Icon icon="iconoir:arrow-right" className="icon text-2xl non-active" />
                  ) : (
                    <Icon icon="heroicons:bars-3-solid" className="icon text-2xl non-active " />
                  )}
                </button>
                <button onClick={mobileMenuControl} type="button" className="sidebar-mobile-toggle">
                  <Icon icon="heroicons:bars-3-solid" className="icon" />
                </button>
                {/* <form className="navbar-search">
                  <input type="text" name="search" placeholder="Search" />
                  <Icon icon="ion:search-outline" className="icon" />
                </form> */}
              </div>
            </div>
            <div className="col-auto min-w-0">
              <div className="d-flex flex-wrap align-items-center justify-content-end gap-2 gap-md-3">
                {/* App switcher - selected app on every page */}
                <AppSwitcherDropdown />
                {/* Default signup credits — rewards-style widget */}
                <CreditPointsHeaderWidget />
                {/* ThemeToggleButton */}
                <ThemeToggleButton />

                <div className="dropdown">
                  <button
                    className="d-flex justify-content-center align-items-center rounded-circle"
                    type="button"
                    data-bs-toggle="dropdown"
                  >
                    <img
                      src="/assets/images/user.png"
                      alt="image_user"
                      className="w-40-px h-40-px object-fit-cover rounded-circle"
                    />
                  </button>
                  <div className="dropdown-menu to-top dropdown-menu-sm">
                    <div className="py-12 px-16 radius-8 bg-primary-50 mb-16 d-flex align-items-center justify-content-between gap-2">
                      <div>
                        <h6 className="text-lg text-primary-light fw-semibold mb-2">
                          {innerUser?.email || user?.email || "Test User"}
                        </h6>
                        <span className="text-secondary-light fw-medium text-sm">{roleLabel}</span>
                      </div>
                      <button type="button" className="hover-text-danger">
                        <Icon icon="radix-icons:cross-1" className="icon text-xl" />
                      </button>
                    </div>
                    <ul className="to-top-list">
                      <li>
                        <Link
                          className="dropdown-item text-black px-0 py-8 hover-bg-transparent hover-text-primary d-flex align-items-center gap-3"
                          href="/wavespeed-keys"
                        >
                          <Icon icon="mdi:key-variant" className="icon text-xl" /> WaveSpeed keys
                        </Link>
                      </li>
                      {isAdmin &&
                        ADMIN_ONLY_TABS.map((tab) => (
                          <li key={tab.key}>
                            <Link
                              className="dropdown-item text-black px-0 py-8 hover-bg-transparent hover-text-primary d-flex align-items-center gap-3"
                              href={tab.href}
                            >
                              <Icon icon={tab.icon} className="icon text-xl" /> {tab.label}
                            </Link>
                          </li>
                        ))}
                      <li onClick={logout}>
                        <Link
                          className="dropdown-item text-black px-0 py-8 hover-bg-transparent hover-text-danger d-flex align-items-center gap-3"
                          href="#"
                        >
                          <Icon icon="lucide:power" className="icon text-xl" /> Log Out
                        </Link>
                      </li>
                    </ul>
                  </div>
                </div>
                {/* Profile dropdown end */}
              </div>
            </div>
          </div>
        </div>

        {/* dashboard-main-body */}
        <div className="dashboard-main-body">
          <Toaster position="top-right" reverseOrder={false} />
          {children}
        </div>

        {/* Footer section */}
        <footer className="d-footer">
          <div className="row align-items-center justify-content-between">
            <div className="col-auto">
              <p className="mb-0">© 2025. All Rights Reserved.</p>
            </div>
          </div>
        </footer>
      </main>
    </section>
  );
};

export default MasterLayout;
