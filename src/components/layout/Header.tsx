import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  ShoppingCart, 
  User, 
  Menu, 
  X, 
  Plus,
  LogOut,
  Settings,
  Package,
  LayoutDashboard,
  Store,
  Heart,
  MessageSquare,
  ShieldCheck,
  Gavel,
  ImageIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SmartSearchInput } from "@/components/search/SmartSearchInput";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ThemeToggle";
import logoImage from "@/assets/logo.png";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import HeaderInstallButton from "@/components/layout/HeaderInstallButton";

const Header: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, profile, isAdmin, isSeller, userRole, signOut } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const handleSearch = () => {
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 glass border-b">
      <div className="container mx-auto px-4">
        {/* Top bar */}
        <div className="flex items-center justify-between min-h-16 gap-2 sm:gap-4">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 shrink-0 group">
            <div className="relative">
              <img 
                src={logoImage} 
                alt="NetPlex Marketplace - سوق غزة" 
                width="64"
                height="64"
                className="w-14 h-14 sm:w-16 sm:h-16 object-contain transition-all duration-300 group-hover:scale-110 drop-shadow-lg group-hover:drop-shadow-[0_0_10px_rgba(225,6,0,0.7)]" 
              />
            </div>
            <span className="font-bold text-lg sm:text-xl md:text-2xl hidden sm:block tracking-tight transition-colors duration-300" dir="ltr">
              <span className="text-foreground">Net</span><span className="text-primary">Plex</span>
            </span>
          </Link>

          {/* Search - Desktop */}
          <div className="flex-1 max-w-xl hidden md:block">
            <SmartSearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              onSubmit={handleSearch}
              placeholder="ابحث عن منتجات..."
            />
          </div>

          {/* Actions */}
          <div className="flex flex-wrap justify-end items-center gap-1 sm:gap-2 min-w-0 py-2">
            {/* Theme Toggle */}
            <ThemeToggle />
            {/* Install (mobile only, when available) */}
            <HeaderInstallButton />
            {/* Admin dashboard button */}
            {user && isAdmin && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/admin")}
                aria-label="لوحة التحكم"
                title="لوحة التحكم"
              >
                <LayoutDashboard className="h-5 w-5" />
              </Button>
            )}
            {/* My Store button - only for sub_admin/admin */}
            {user && (userRole === "sub_admin" || isAdmin) && (
              <Button 
                onClick={() => navigate("/seller/my-store")} 
                className="btn-brand hidden sm:flex"
                size="sm"
              >
                <Store className="h-4 w-4 ml-1" />
                <span className="hidden md:inline">متجري</span>
              </Button>
            )}

            {/* Wishlist */}
            {user && (
              <Button variant="ghost" size="icon" onClick={() => navigate("/wishlist")} aria-label="قائمة الأمنيات" title="قائمة الأمنيات">
                <Heart className="h-5 w-5" />
              </Button>
            )}

            {/* Messages */}
            {user && (
              <Button variant="ghost" size="icon" onClick={() => navigate("/messages")} aria-label="الرسائل" title="الرسائل">
                <MessageSquare className="h-5 w-5" />
              </Button>
            )}

            {/* Notifications */}
            {user && <NotificationBell />}

            <Button
              variant="ghost"
              size="icon"
              className="relative"
              onClick={() => navigate("/cart")}
              aria-label="عربة التسوق"
              title="عربة التسوق"
            >
              <ShoppingCart className="h-5 w-5" />
              {itemCount > 0 && (
                <Badge 
                  variant="destructive" 
                  className="absolute -top-1 -left-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
                >
                  {itemCount}
                </Badge>
              )}
            </Button>

            {/* User menu */}
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full" aria-label="قائمة الحساب">
                    {profile?.avatar_url ? (
                      <img 
                        src={profile.avatar_url} 
                        alt={profile.name ? `صورة ${profile.name}` : "صورة الحساب"} 
                        className="h-8 w-8 rounded-full object-cover"
                      />
                    ) : (
                      <User className="h-5 w-5" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="font-medium">{profile?.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator />
                  
                  {isAdmin && (
                    <DropdownMenuItem onClick={() => navigate("/admin")}>
                      <LayoutDashboard className="ml-2 h-4 w-4" />
                      لوحة التحكم
                    </DropdownMenuItem>
                  )}

                  {(userRole === "sub_admin" || isAdmin) && (
                    <DropdownMenuItem onClick={() => navigate("/seller/my-store")}>
                      <Store className="ml-2 h-4 w-4" />
                      متجري
                    </DropdownMenuItem>
                  )}
                  
                  {isSeller && (
                    <DropdownMenuItem onClick={() => navigate("/seller/dashboard")}>
                      <Package className="ml-2 h-4 w-4" />
                      طلباتي
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem onClick={() => navigate("/following")}>
                    <Heart className="ml-2 h-4 w-4" />
                    متابعاتي
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => navigate("/deals")}>
                    <ShieldCheck className="ml-2 h-4 w-4" />
                    صفقاتي (ضمان الاستلام)
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => navigate("/auctions")}>
                    <Gavel className="ml-2 h-4 w-4" />
                    المزادات
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => navigate("/image-search")}>
                    <ImageIcon className="ml-2 h-4 w-4" />
                    بحث بالصورة
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => navigate("/profile")}>
                    <Settings className="ml-2 h-4 w-4" />
                    الإعدادات
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />
                  
                  <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
                    <LogOut className="ml-2 h-4 w-4" />
                    تسجيل الخروج
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="outline" onClick={() => navigate("/auth")}>
                تسجيل الدخول
              </Button>
            )}

            {/* Mobile menu toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "إغلاق القائمة" : "فتح القائمة"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Search - Mobile */}
        <div className="pb-3 md:hidden">
          <SmartSearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            onSubmit={handleSearch}
            placeholder="ابحث عن منتجات..."
          />
        </div>

        {/* Mobile menu */}
        {mobileMenuOpen && (
          <div className="md:hidden pb-4 border-t pt-4 animate-fade-in">
            <nav className="flex flex-col gap-2">
              <Link 
                to="/categories" 
                className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                الأقسام
              </Link>
              <Link 
                to="/daily-deals" 
                className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                🔥 صفقات اليوم
              </Link>
              <Link
                to="/auctions"
                className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Gavel className="h-4 w-4" />
                المزادات
              </Link>
              <Link
                to="/image-search"
                className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-2"
                onClick={() => setMobileMenuOpen(false)}
              >
                <ImageIcon className="h-4 w-4" />
                بحث بالصورة
              </Link>
              {user && (
                <Link
                  to="/deals"
                  className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <ShieldCheck className="h-4 w-4" />
                  صفقاتي
                </Link>
              )}
              {user && (
                <Link 
                  to="/following" 
                  className="px-4 py-2 rounded-lg hover:bg-secondary transition-colors flex items-center gap-2"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Heart className="h-4 w-4" />
                  متابعاتي
                </Link>
              )}
              {user && (
                <Link 
                  to="/sell/new" 
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Plus className="inline-block h-4 w-4 ml-1" />
                  أضف منتج
                </Link>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
