import React, { useState, useEffect } from 'react';
import { 
  Menu, 
  X, 
  Sun, 
  Moon, 
  ChevronDown, 
  BookOpen, 
  ShoppingBag, 
  GraduationCap, 
  Award, 
  LogIn, 
  Phone, 
  Info,
  UserCheck,
  Shield,
  Layers,
  HelpCircle,
  Share2,
  MessageCircle,
  Check,
  Copy
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import SunshineLogo from '../SunshineLogo';
import { WhatsAppIcon } from '../WhatsAppIcon';
import { useNavigate } from 'react-router-dom';

interface NavbarProps {
  activeSection: string;
  setActiveSection: (sec: string) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenSupportForm?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  setActiveSection,
  theme,
  onToggleTheme,
  onOpenSupportForm
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [expandedMobileCategory, setExpandedMobileCategory] = useState<string | null>(null);
  const [showNavShare, setShowNavShare] = useState(false);
  const [copiedNavShareLink, setCopiedNavShareLink] = useState(false);
  const navigate = useNavigate();

  // Scroll detection for compact sticky header behavior
  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 20;
      setIsScrolled((prev) => (prev !== scrolled ? scrolled : prev));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleNavClick = (sectionId: string) => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
    setActiveSection(sectionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRouteClick = (path: string) => {
    setMobileMenuOpen(false);
    setActiveDropdown(null);
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSectionLink = (e: React.MouseEvent<HTMLAnchorElement>, sectionId: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    handleNavClick(sectionId);
  };

  const onRouteLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    handleRouteClick(path);
  };

  // Grouped Navigation Data Structures (canonical URLs for crawlability)
  const coursesDropdown = [
    { label: 'Class 6 Junior Foundation', desc: 'NCERT Math, Science & Grammar', href: '/courses/class-6', action: () => handleRouteClick('/courses/class-6') },
    { label: 'Class 7 Middle School', desc: 'Concept Building & Practice', href: '/courses/class-7', action: () => handleRouteClick('/courses/class-7') },
    { label: 'Class 8 Apex Learning', desc: 'High School Foundation Prep', href: '/courses/class-8', action: () => handleRouteClick('/courses/class-8') },
    { label: 'Class 9 Board Foundation', desc: 'Physics, Chem & Math Focus', href: '/courses/class-9', action: () => handleRouteClick('/courses/class-9') },
    { label: 'Class 10 Board Specialist', desc: 'High Scoring Board Exam Batch', href: '/courses/class-10', action: () => handleRouteClick('/courses/class-10') },
    { label: 'All Courses Directory', desc: 'Explore all tuition programs', href: '/courses', action: () => handleRouteClick('/courses') }
  ];

  const admissionsDropdown = [
    { label: 'Admissions Hub', desc: 'Overview & registration status', href: '/enroll', action: () => handleRouteClick('/enroll') },
    { label: 'Admission Process', desc: 'Step-by-step registration guide', href: '/enroll', action: () => handleRouteClick('/enroll') },
    { label: 'Online Admission Form', desc: 'Apply digitally in 2 minutes', href: '/enroll', action: () => handleRouteClick('/enroll') },
    { label: 'Fee Structure & Policies', desc: 'Affordable monthly fee details', href: '/fees', action: () => handleRouteClick('/fees') },
    { label: 'Scholarships & Concessions', desc: 'Merit-based fee reductions', href: '/enroll', action: () => handleRouteClick('/enroll') },
    { label: 'Admissions FAQ', desc: 'Common parent queries answered', href: '/enroll', action: () => handleRouteClick('/enroll') }
  ];

  const resourcesDropdown = [
    { label: 'All Study Resources', desc: 'Browse complete academic library', href: '/resources', action: () => handleRouteClick('/resources') },
    { label: 'Important Questions', desc: 'Chapter-wise board question banks', href: '/resources/important-questions', action: () => handleRouteClick('/resources/important-questions') },
    { label: 'Chapter Notes', desc: 'Detailed NCERT chapter summaries', href: '/resources/notes', action: () => handleRouteClick('/resources/notes') },
    { label: 'Sample Papers', desc: 'Mock tests & sample question papers', href: '/resources/sample-papers', action: () => handleRouteClick('/resources/sample-papers') },
    { label: 'Formula Sheets', desc: 'Math & Science formula quick revision', href: '/resources/formula-sheets', action: () => handleRouteClick('/resources/formula-sheets') },
    { label: 'Worksheets', desc: 'Classroom & homework worksheets', href: '/resources/worksheets', action: () => handleRouteClick('/resources/worksheets') },
    { label: 'Syllabus & Blueprints', desc: 'Official CBSE exam outlines', href: '/resources/syllabus', action: () => handleRouteClick('/resources/syllabus') }
  ];

  const storeDropdown = [
    { label: 'Sunshine Store Home', desc: 'All Books & Student Essentials', href: '/store', action: () => handleRouteClick('/store') },
    { label: 'Books', desc: 'NCERT & reference textbooks', href: '/store/books', action: () => handleRouteClick('/store/books') },
    { label: 'Printed Study Material', desc: 'Printed notes & study kits', href: '/store/study-material', action: () => handleRouteClick('/store/study-material') },
    { label: 'Practice Papers', desc: 'Printed mock exam packages', href: '/store/practice-papers', action: () => handleRouteClick('/store/practice-papers') },
    { label: 'Notebooks & Registers', desc: 'Spiral notebooks & practice sheets', href: '/store/notebooks', action: () => handleRouteClick('/store/notebooks') },
    { label: 'Stationery & Geometry', desc: 'Pens, highlighters & geometry kits', href: '/store/stationery', action: () => handleRouteClick('/store/stationery') },
    { label: 'Student Essentials', desc: 'Study lamps, timers & desk accessories', href: '/store/essentials', action: () => handleRouteClick('/store/essentials') }
  ];

  const aboutDropdown = [
    { label: 'About Sunshine Classes', desc: 'Our legacy of educational excellence', href: '/about', action: () => handleRouteClick('/about') },
    { label: 'Faculty & Mentors', desc: 'Teaching staff & guidance', href: '/faculty', action: () => handleRouteClick('/faculty') },
    { label: 'Classroom Gallery', desc: 'Campus & learning spaces', href: '/gallery', action: () => handleRouteClick('/gallery') },
    { label: 'Contact & Helpdesk', desc: 'Address, timings & phone numbers', href: '/contact', action: () => handleRouteClick('/contact') }
  ];

  const loginDropdown = [
    { 
      label: 'Student Portal', 
      desc: 'Student & Parent access for homework, tests & fees', 
      href: '/login/student',
      icon: <UserCheck size={16} className="text-brand-blue" />, 
      action: () => handleRouteClick('/login/student') 
    },
    { 
      label: 'Administration Portal', 
      desc: 'Staff portal for Teachers, Admin, Reception & Accountants', 
      href: '/login/admin',
      icon: <Shield size={16} className="text-slate-800 dark:text-slate-200" />, 
      action: () => handleRouteClick('/login/admin') 
    }
  ];

  return (
    <header className={`sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md transition-all duration-300 ${isScrolled ? 'shadow-md h-16' : 'h-16 sm:h-20'}`}>
      <div className="mx-auto max-w-7xl px-3 sm:px-4 lg:px-6 2xl:px-8 h-full flex items-center justify-between gap-1.5 sm:gap-2 lg:gap-3">
        
        {/* Brand Logo & Name */}
        <a
          id="nav-logo-btn"
          href="/"
          onClick={(e) => onSectionLink(e, 'home')}
          className="flex items-center gap-1.5 sm:gap-2 cursor-pointer text-left focus:outline-none shrink-0"
          title="Sunshine Classes Home"
        >
          <SunshineLogo size="sm" showText={true} textColor={theme === 'dark' ? 'light' : 'dark'} />
        </a>

        {/* Desktop Grouped Navigation Menu */}
        <nav aria-label="Primary navigation" className="hidden xl:flex items-center gap-0.5 2xl:gap-1 text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
          
          {/* Home */}
          <a
            id="btn-nav-home"
            href="/"
            onClick={(e) => onSectionLink(e, 'home')}
            className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeSection === 'home'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Home
          </a>

          {/* Courses Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setActiveDropdown('courses')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-courses"
              href="/courses"
              onClick={(e) => onSectionLink(e, 'courses')}
              className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                activeSection === 'courses'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>Courses</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${activeDropdown === 'courses' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'courses' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 mt-1 w-60 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-0.5"
                >
                  {coursesDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer block"
                    >
                      <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Admissions Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setActiveDropdown('admissions')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-admissions"
              href="/enroll"
              onClick={(e) => onSectionLink(e, 'admissions')}
              className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                activeSection === 'admissions'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>Admissions</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${activeDropdown === 'admissions' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'admissions' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 mt-1 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-0.5"
                >
                  {admissionsDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer block"
                    >
                      <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Resources Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setActiveDropdown('resources')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-resources"
              href="/resources"
              onClick={(e) => onRouteLink(e, '/resources')}
              className="px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1 whitespace-nowrap"
            >
              <span>Resources</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${activeDropdown === 'resources' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'resources' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 mt-1 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-0.5"
                >
                  {resourcesDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer block"
                    >
                      <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sunshine Store Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setActiveDropdown('store')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-store"
              href="/store"
              onClick={(e) => onRouteLink(e, '/store')}
              className="px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 whitespace-nowrap"
            >
              <ShoppingBag size={14} className="text-amber-500 shrink-0" />
              <span className="hidden 2xl:inline">Sunshine </span><span>Store</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${activeDropdown === 'store' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'store' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 mt-1 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-0.5"
                >
                  {storeDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2 rounded-xl hover:bg-amber-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer block"
                    >
                      <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Results Direct Nav */}
          <a
            id="btn-nav-results"
            href="/results"
            onClick={(e) => onSectionLink(e, 'results')}
            className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeSection === 'results'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Results
          </a>

          {/* About Dropdown */}
          <div 
            className="relative"
            onMouseEnter={() => setActiveDropdown('about')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-about"
              href="/about"
              onClick={(e) => onSectionLink(e, 'about')}
              className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                activeSection === 'about'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>About</span>
              <ChevronDown size={13} className={`transition-transform duration-200 ${activeDropdown === 'about' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'about' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full left-0 mt-1 w-64 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-0.5"
                >
                  {aboutDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer block"
                    >
                      <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Contact */}
          <a
            id="btn-nav-contact"
            href="/contact"
            onClick={(e) => onSectionLink(e, 'contact')}
            className={`px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
              activeSection === 'contact'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Contact
          </a>

        </nav>

        {/* Right Header Action Controls */}
        <div className="flex items-center gap-1.5 xs:gap-2 sm:gap-2.5 shrink-0 justify-end">
          
          {/* Direct Call Desk (Desktop/Tablet) */}
          <a
            id="btn-nav-call-desk"
            href="tel:+918707738284"
            className="hidden md:flex items-center gap-1.5 px-2.5 2xl:px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-xs font-black transition-all cursor-pointer min-h-[38px] sm:min-h-[42px] shrink-0"
            title="Call Admission Helpdesk directly at 8707738284"
            aria-label="Call Admission Helpdesk directly at 8707738284"
          >
            <Phone size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="hidden 2xl:inline">8707738284</span>
          </a>

          {/* Direct WhatsApp (Desktop/Tablet) */}
          <a
            id="btn-nav-whatsapp"
            href="https://wa.me/919161586254?text=Hello!%20I%20want%20to%20inquire%20about%20Sunshine%20Classes."
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-1.5 px-2.5 2xl:px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-xs font-black transition-all cursor-pointer min-h-[38px] sm:min-h-[42px] shrink-0"
            title="Chat on WhatsApp (9161586254)"
            aria-label="Chat on WhatsApp at 9161586254"
          >
            <MessageCircle size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="hidden 2xl:inline">WhatsApp</span>
          </a>

          {/* Theme Switcher */}
          <button
            id="btn-nav-theme-toggle"
            onClick={onToggleTheme}
            className="p-1.5 xs:p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer min-h-[36px] min-w-[36px] sm:min-h-[42px] sm:min-w-[42px] flex items-center justify-center shrink-0"
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            aria-label="Toggle theme mode"
          >
            {theme === 'dark' ? <Sun size={16} className="text-amber-400 sm:w-[18px] sm:h-[18px]" /> : <Moon size={16} className="text-slate-700 dark:text-slate-300 sm:w-[18px] sm:h-[18px]" />}
          </button>

          {/* Share Portal Button */}
          <div className="relative hidden sm:block">
            <button
              id="btn-nav-share-portal"
              type="button"
              onClick={() => setShowNavShare(!showNavShare)}
              className="p-2 2xl:px-3 2xl:py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer min-h-[38px] sm:min-h-[42px] flex items-center gap-1.5 text-xs font-bold shrink-0"
              title="Share Sunshine Classes Portal"
            >
              <Share2 size={15} className="text-brand-blue shrink-0" />
              <span className="hidden 2xl:inline">Share</span>
            </button>

            <AnimatePresence>
              {showNavShare && (
                <>
                  <div 
                    className="fixed inset-0 z-40" 
                    onClick={() => setShowNavShare(false)} 
                  />
                  <motion.div
                    id="dropdown-nav-share-portal"
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-2 z-50"
                  >
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100">Share ERP Portal</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Sunshine Classes Pihani</p>
                    </div>

                    <a
                      id="btn-nav-share-whatsapp"
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent("Join Sunshine Classes ERP Portal: " + window.location.origin)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowNavShare(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-400 rounded-xl transition-colors cursor-pointer"
                    >
                      <MessageCircle size={16} className="text-emerald-600 shrink-0" />
                      <span>Share via WhatsApp</span>
                    </a>

                    <button
                      type="button"
                      id="btn-nav-share-copy"
                      onClick={() => {
                        navigator.clipboard.writeText(window.location.origin);
                        setCopiedNavShareLink(true);
                        setTimeout(() => setCopiedNavShareLink(false), 2500);
                        setShowNavShare(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-brand-blue/10 hover:text-brand-blue rounded-xl transition-colors cursor-pointer"
                    >
                      {copiedNavShareLink ? <Check size={16} className="text-emerald-600 shrink-0" /> : <Copy size={16} className="text-brand-blue shrink-0" />}
                      <span>{copiedNavShareLink ? 'Link Copied!' : 'Copy Portal Link'}</span>
                    </button>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Login Dropdown (Replaces ERP technical label) */}
          <div 
            className="relative hidden sm:block"
            onMouseEnter={() => setActiveDropdown('login')}
            onMouseLeave={() => setActiveDropdown(null)}
          >
            <a
              id="btn-nav-login"
              href="/login"
              rel="nofollow"
              onClick={(e) => onRouteLink(e, '/login')}
              className="flex items-center gap-1.5 px-2.5 2xl:px-3.5 py-2 2xl:py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-extrabold text-xs transition-all cursor-pointer min-h-[38px] sm:min-h-[42px] shrink-0"
            >
              <LogIn size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Login</span>
              <ChevronDown size={12} className={`transition-transform duration-200 ${activeDropdown === 'login' ? 'rotate-180' : ''}`} />
            </a>

            <AnimatePresence>
              {activeDropdown === 'login' && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full right-0 mt-1 w-56 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xl z-50 space-y-1"
                >
                  {loginDropdown.map((item, idx) => (
                    <a
                      key={idx}
                      href={item.href}
                      rel="nofollow"
                      onClick={(e) => onRouteLink(e, item.href)}
                      className="w-full p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer flex items-start gap-2.5"
                    >
                      <div className="mt-0.5">{item.icon}</div>
                      <div>
                        <div className="font-bold text-xs text-slate-800 dark:text-white">{item.label}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{item.desc}</div>
                      </div>
                    </a>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Sole Highlighted Primary Action CTA: Enroll Now */}
          <a
            id="btn-nav-enroll-now"
            href="/enroll"
            onClick={(e) => onSectionLink(e, 'admissions')}
            className="flex items-center gap-1 sm:gap-1.5 px-2 xs:px-3 sm:px-4 py-1.5 xs:py-2 sm:py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-black text-[11px] xs:text-xs shadow-md transition-all cursor-pointer shrink-0 min-h-[36px] sm:min-h-[42px]"
          >
            <GraduationCap size={14} className="shrink-0 sm:w-[15px] sm:h-[15px]" />
            <span className="hidden xs:inline">Enroll Now</span>
            <span className="xs:hidden">Enroll</span>
          </a>

          {/* Mobile Quick Call Button (Contact button) */}
          <a
            id="btn-nav-mobile-call"
            href="tel:+918707738284"
            className="xl:hidden flex items-center justify-center p-1.5 xs:p-2 sm:p-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-xs cursor-pointer min-h-[36px] min-w-[36px] sm:min-h-[42px] sm:min-w-[42px] shrink-0"
            title="Call Admission Desk (8707738284)"
            aria-label="Call Admission Desk at 8707738284"
          >
            <Phone size={15} className="stroke-[2.5] sm:w-[17px] sm:h-[17px]" />
          </a>

          {/* Mobile Drawer Toggle (Menu icon) */}
          <button
            id="btn-nav-mobile-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-1.5 xs:p-2 sm:p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer min-h-[36px] min-w-[36px] sm:min-h-[42px] sm:min-w-[42px] flex items-center justify-center shrink-0"
            aria-label="Toggle mobile navigation menu"
          >
            {mobileMenuOpen ? <X size={18} className="sm:w-5 sm:h-5" /> : <Menu size={18} className="sm:w-5 sm:h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="xl:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-5 space-y-3 max-h-[80vh] overflow-y-auto">
              
              {/* Home Link */}
              <a
                id="mobile-nav-home"
                href="/"
                onClick={(e) => onSectionLink(e, 'home')}
                className="w-full text-left py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
              >
                <span>🏠 Home</span>
              </a>

              {/* Courses Accordion */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  id="mobile-accordion-courses"
                  type="button"
                  onClick={() => setExpandedMobileCategory(expandedMobileCategory === 'courses' ? null : 'courses')}
                  className="w-full text-left py-2.5 px-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
                >
                  <span>🎓 Courses</span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${expandedMobileCategory === 'courses' ? 'rotate-180' : ''}`} />
                </button>
                {expandedMobileCategory === 'courses' && (
                  <div className="p-2 bg-white dark:bg-slate-900 space-y-1 border-t border-slate-100 dark:border-slate-800">
                    {coursesDropdown.map((c, idx) => (
                      <a
                        key={idx}
                        href={c.href}
                        onClick={(e) => onRouteLink(e, c.href)}
                        className="w-full text-left p-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 block"
                      >
                        {c.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Admissions Accordion */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  id="mobile-accordion-admissions"
                  type="button"
                  onClick={() => setExpandedMobileCategory(expandedMobileCategory === 'admissions' ? null : 'admissions')}
                  className="w-full text-left py-2.5 px-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
                >
                  <span>📋 Admissions</span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${expandedMobileCategory === 'admissions' ? 'rotate-180' : ''}`} />
                </button>
                {expandedMobileCategory === 'admissions' && (
                  <div className="p-2 bg-white dark:bg-slate-900 space-y-1 border-t border-slate-100 dark:border-slate-800">
                    {admissionsDropdown.map((a, idx) => (
                      <a
                        key={idx}
                        href={a.href}
                        onClick={(e) => onRouteLink(e, a.href)}
                        className="w-full text-left p-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 block"
                      >
                        {a.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Resources Accordion */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  id="mobile-accordion-resources"
                  type="button"
                  onClick={() => setExpandedMobileCategory(expandedMobileCategory === 'resources' ? null : 'resources')}
                  className="w-full text-left py-2.5 px-3 bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
                >
                  <span>📚 Study Resources</span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${expandedMobileCategory === 'resources' ? 'rotate-180' : ''}`} />
                </button>
                {expandedMobileCategory === 'resources' && (
                  <div className="p-2 bg-white dark:bg-slate-900 space-y-1 border-t border-slate-100 dark:border-slate-800">
                    {resourcesDropdown.map((r, idx) => (
                      <a
                        key={idx}
                        href={r.href}
                        onClick={(e) => onRouteLink(e, r.href)}
                        className="w-full text-left p-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 block"
                      >
                        {r.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Sunshine Store Accordion */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <button
                  id="mobile-accordion-store"
                  type="button"
                  onClick={() => setExpandedMobileCategory(expandedMobileCategory === 'store' ? null : 'store')}
                  className="w-full text-left py-2.5 px-3 bg-amber-500/10 dark:bg-amber-500/20 font-bold text-xs text-amber-700 dark:text-amber-400 flex items-center justify-between"
                >
                  <span className="flex items-center gap-1.5">
                    <ShoppingBag size={14} />
                    <span>Sunshine Store</span>
                  </span>
                  <ChevronDown size={14} className={`transition-transform duration-200 ${expandedMobileCategory === 'store' ? 'rotate-180' : ''}`} />
                </button>
                {expandedMobileCategory === 'store' && (
                  <div className="p-2 bg-white dark:bg-slate-900 space-y-1 border-t border-slate-100 dark:border-slate-800">
                    {storeDropdown.map((s, idx) => (
                      <a
                        key={idx}
                        href={s.href}
                        onClick={(e) => onRouteLink(e, s.href)}
                        className="w-full text-left p-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 block"
                      >
                        {s.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>

              {/* Results Direct Link */}
              <a
                id="mobile-nav-results"
                href="/results"
                onClick={(e) => onSectionLink(e, 'results')}
                className={`w-full text-left py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-between ${
                  activeSection === 'results'
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-black'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                }`}
              >
                <span>🏆 Academic Results &amp; Merit List</span>
              </a>

              {/* About Link */}
              <a
                id="mobile-nav-about"
                href="/about"
                onClick={(e) => onSectionLink(e, 'about')}
                className="w-full text-left py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
              >
                <span>🏫 About Sunshine Classes</span>
              </a>

              {/* Contact Link */}
              <a
                id="mobile-nav-contact"
                href="/contact"
                onClick={(e) => onSectionLink(e, 'contact')}
                className="w-full text-left py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between"
              >
                <span>📞 Contact &amp; Campus Helpdesk</span>
              </a>

              {/* Mobile Quick Connect Bar (Voice Call & WhatsApp) */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <a
                  id="mobile-drawer-btn-call"
                  href="tel:+918707738284"
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-amber-100/60 transition-colors"
                >
                  <Phone size={14} className="text-amber-500" />
                  <span>Call Desk</span>
                </a>
                <a
                  id="mobile-drawer-btn-whatsapp"
                  href="https://wa.me/919161586254?text=Hello!%20I%20want%20to%20inquire%20about%20Sunshine%20Classes%20tuitions."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 text-slate-800 dark:text-slate-100 text-xs font-bold hover:bg-emerald-100/60 transition-colors"
                >
                  <MessageCircle size={14} className="text-emerald-600" />
                  <span>WhatsApp</span>
                </a>
              </div>

              {/* Bottom Drawer Actions */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <a
                  id="mobile-btn-enroll-now"
                  href="/enroll"
                  onClick={(e) => onSectionLink(e, 'admissions')}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-amber-500 text-white font-black text-xs shadow-md min-h-[44px]"
                >
                  <GraduationCap size={16} />
                  <span>Enroll Now (Online Admission)</span>
                </a>

                <a
                  id="mobile-btn-student-login"
                  href="/login/student"
                  rel="nofollow"
                  onClick={(e) => onRouteLink(e, '/login/student')}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-brand-blue text-white font-bold text-xs shadow-md min-h-[44px] cursor-pointer"
                >
                  <UserCheck size={16} />
                  <span>Student Portal</span>
                </a>

                <a
                  id="mobile-btn-admin-login"
                  href="/login/admin"
                  rel="nofollow"
                  onClick={(e) => onRouteLink(e, '/login/admin')}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-slate-800 dark:bg-slate-700 text-white font-bold text-xs shadow-md min-h-[44px] cursor-pointer"
                >
                  <Shield size={16} />
                  <span>Administration Portal</span>
                </a>

                {onOpenSupportForm && (
                  <button
                    id="mobile-btn-support"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSupportForm();
                    }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-purple-200 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 bg-purple-50/50 dark:bg-purple-950/30 text-xs font-bold min-h-[44px]"
                  >
                    <HelpCircle size={15} />
                    <span>Report Admission Failure</span>
                  </button>
                )}
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
