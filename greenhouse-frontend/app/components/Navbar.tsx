"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useSelector, useDispatch } from "react-redux";
import { RootState, AppDispatch } from "../../store/store";
import { logout } from "../../features/authSlice";

const navLinkClass =
  "text-sm font-medium text-gray-600 hover:text-emerald-600 transition-colors duration-200 relative after:absolute after:left-0 after:bottom-[-2px] after:h-0.5 after:w-0 after:bg-emerald-500 after:transition-all after:duration-200 hover:after:w-full";

export default function Navbar() {
  const dispatch = useDispatch<AppDispatch>();
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated } = useSelector((state: RootState) => state.auth);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    dispatch(logout());
    setProfileOpen(false);
    router.push("/");
  };

  const isActive = (path: string) => pathname === path;

  return (
    <nav className="bg-white border-b border-emerald-100 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Left: Logo */}
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 group transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
          >
            <span className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center shadow-md group-hover:bg-emerald-500 group-hover:shadow-lg transition-all duration-200">
              <svg
                className="w-4 h-4 text-white"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
              </svg>
            </span>
            <span className="font-semibold text-gray-800 group-hover:text-emerald-700 transition-colors duration-200">
              Smart Farm
            </span>
          </Link>

          {/* Center: Nav links */}
          <div className="hidden sm:flex items-center gap-8">
            <Link
              href="/"
              className={`${navLinkClass} ${isActive("/") ? "text-emerald-600 after:w-full" : ""}`}
            >
              Home
            </Link>
            <Link
              href="/about"
              className={`${navLinkClass} ${isActive("/about") ? "text-emerald-600 after:w-full" : ""}`}
            >
              About
            </Link>
            <Link
              href="/contact"
              className={`${navLinkClass} ${isActive("/contact") ? "text-emerald-600 after:w-full" : ""}`}
            >
              Contact
            </Link>
          </div>

          {/* Right: Auth-dependent */}
          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                {user.role === "admin" && (
                  <Link
                    href="/admin"
                    className="px-4 py-2 rounded-full text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-1 transition-all duration-200 active:scale-[0.98]"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  href="/dashboard"
                  className="px-4 py-2 rounded-full text-sm font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-1 transition-all duration-200 active:scale-[0.98]"
                >
                  Dashboard
                </Link>
                <div className="relative" ref={profileRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen((o) => !o)}
                    onMouseEnter={() => setProfileOpen(true)}
                    className="w-9 h-9 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xs font-medium shadow-md hover:bg-emerald-500 hover:scale-110 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 transition-all duration-200 active:scale-95"
                    aria-label="Profile menu"
                    aria-expanded={profileOpen}
                  >
                    {user.user_name?.charAt(0)?.toUpperCase() || "?"}
                  </button>
                  {profileOpen && (
                    <div
                      className="absolute right-0 top-full mt-2 w-52 py-2 bg-white border border-emerald-100 rounded-xl shadow-lg"
                      onMouseLeave={() => setProfileOpen(false)}
                    >
                      <div className="px-4 py-3 border-b border-emerald-50">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {user.user_name}
                        </p>
                        <p className="text-xs text-gray-500 truncate mt-0.5">{user.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 font-medium transition-colors duration-150"
                      >
                        Log out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : ( 
              <Link
                href="/auth"
                className="font-bold px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-md font-medium shadow-md hover:bg-emerald-500 hover:shadow-lg hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2 active:scale-[0.98] transition-all duration-200"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
