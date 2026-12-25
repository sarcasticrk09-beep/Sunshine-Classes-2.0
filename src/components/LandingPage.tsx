/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  Phone,
  MessageSquare,
  Award,
  BookOpen,
  Calendar,
  ChevronRight,
  MapPin,
  Clock,
  Star,
  Users,
  CheckCircle,
  FileText,
  Mail,
  Camera,
  Layers,
  ArrowUp,
  X,
  Plus,
  Search,
  Lock,
  AlertCircle,
  Sun,
  Moon,
  Facebook,
  Instagram,
  ExternalLink,
  ShieldCheck,
  GraduationCap,
  Upload,
  Menu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Course, BlogPost, Testimonial, Topper, StudyMaterial, GalleryItem, Admission, Student, FounderMember, InstituteStrength, SubscriptionConfig, Teacher } from '../types';
import { LeadershipSection } from './landing/LeadershipSection';
import SunshineLogo from './SunshineLogo';
import { CloudinaryUpload } from './CloudinaryUpload';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { trackCTAClick, trackContactClick } from './SEOHead';

// Modular Landing Page Components
import { Navbar } from './landing/Navbar';
import { HeroSection } from './landing/HeroSection';
import { CoursesSection } from './landing/CoursesSection';
import { StudyMaterialShowcase } from './landing/StudyMaterialShowcase';
import { ToppersSection } from './landing/ToppersSection';
import { TopperCard } from './merit/TopperCard';
import { FacultySection } from './landing/FacultySection';
import { TestimonialsSection } from './landing/TestimonialsSection';
import { ContactSection } from './landing/ContactSection';
import { QuickInquiryDrawer } from './landing/QuickInquiryDrawer';
import { Footer } from './landing/Footer';
import { MobileBottomNav } from './landing/MobileBottomNav';
import { UNIVERSAL_COURSES, getCourseBySlug } from '../data/coursesData';
import { CrashCourseLaunchModal } from './landing/CrashCourseLaunchModal';
import { CRASH_COURSE_POPUP_SESSION_KEY } from '../data/crashCourseAwardData';

const PublicStudyMaterialPage = React.lazy(() => import('../pages/PublicStudyMaterialPage'));
const ResultsPage = React.lazy(() => import('./landing/ResultsPage').then((m) => ({ default: m.ResultsPage })));
const FacultyPage = React.lazy(() => import('./landing/FacultyPage').then((m) => ({ default: m.FacultyPage })));
const CourseDirectoryPage = React.lazy(() => import('./courses/CourseDirectoryPage').then((m) => ({ default: m.CourseDirectoryPage })));
const CourseDetailPage = React.lazy(() => import('./courses/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })));
const AdmissionsPage = React.lazy(() => import('./admissions/AdmissionsPage').then((m) => ({ default: m.AdmissionsPage })));

const WhatsAppIcon = ({ className = "w-5 h-5", size = 20 }: { className?: string; size?: number }) => (
  <svg 
    viewBox="0 0 24 24" 
    width={size} 
    height={size} 
    fill="currentColor" 
    className={className}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.746.953 3.71 1.456 5.705 1.457h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

function maskName(name: string): string {
  if (!name) return '';
  return name.split(' ').map(word => {
    if (word.length <= 2) return word.charAt(0) + '*'.repeat(word.length - 1);
    return word.slice(0, 2) + '*'.repeat(word.length - 2);
  }).join(' ');
}

function maskMobile(mobile: string): string {
  if (!mobile) return '';
  const digits = mobile.replace(/\D/g, '');
  if (digits.length <= 4) return '*'.repeat(digits.length);
  return '*'.repeat(digits.length - 4) + digits.slice(-4);
}

interface LandingPageProps {
  courses: Course[];
  blogs: BlogPost[];
  testimonials: Testimonial[];
  toppers: Topper[];
  onAddReview: (review: Omit<Testimonial, 'id'>) => void;
  studyMaterials: StudyMaterial[];
  gallery: GalleryItem[];
  onNavigateToERP: () => void;
  onAddAdmission: (adm: Omit<Admission, 'id' | 'status' | 'date'>) => Promise<string> | string;
  admissions?: Admission[];
  students?: Student[];
  founders?: FounderMember[];
  teachers?: Teacher[];
  strengths?: InstituteStrength[];
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  subConfig: SubscriptionConfig;
  onAddStudyMaterial?: (material: Omit<StudyMaterial, 'id'>) => void;
}

export default function LandingPage({
  courses,
  blogs,
  testimonials,
  toppers,
  onAddReview,
  studyMaterials,
  gallery,
  onNavigateToERP,
  onAddAdmission,
  admissions = [],
  students = [],
  founders = [],
  teachers,
  strengths = [],
  theme,
  onToggleTheme,
  subConfig,
  onAddStudyMaterial
}: LandingPageProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const getSectionFromPath = (pathname: string) => {
    const p = pathname.toLowerCase();
    if (p === '/about' || p.startsWith('/about/')) return 'about';
    if (p === '/faculty') return 'faculty';
    if (p === '/courses' || p.startsWith('/courses/')) return 'courses';
    if (p === '/enroll' || p === '/admissions' || p.startsWith('/admissions/')) return 'admissions';
    if (p === '/results' || p.startsWith('/results/')) return 'results';
    if (p === '/resources' || p.startsWith('/resources/')) return 'resources';
    if (p === '/gallery') return 'gallery';
    if (p === '/contact') return 'contact';
    return 'home';
  };

  const activeSection = getSectionFromPath(location.pathname);
  const [isCourseNavLoading, setIsCourseNavLoading] = useState(false);
  const [isCrashCoursePopupOpen, setIsCrashCoursePopupOpen] = useState(false);
  const [isCallbackDrawerOpen, setIsCallbackDrawerOpen] = useState(false);

  const handleCloseCrashCoursePopup = () => {
    setIsCrashCoursePopupOpen(false);
    try {
      sessionStorage.setItem(CRASH_COURSE_POPUP_SESSION_KEY, 'true');
    } catch {
      // Ignore storage availability errors
    }
  };

  useEffect(() => {
    if (activeSection !== 'home') return;
    try {
      if (sessionStorage.getItem(CRASH_COURSE_POPUP_SESSION_KEY) === 'true') {
        return;
      }
    } catch {
      // Proceed even if sessionStorage is unavailable
    }

    let minDelayElapsed = false;
    let opened = false;

    const tryOpen = () => {
      if (opened || !minDelayElapsed) return;
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const progress = window.scrollY / scrollable;
      if (progress < 0.4) return;
      opened = true;
      try {
        sessionStorage.setItem(CRASH_COURSE_POPUP_SESSION_KEY, 'true');
      } catch {
        // Ignore storage availability errors
      }
      setIsCrashCoursePopupOpen(true);
    };

    const timer = window.setTimeout(() => {
      minDelayElapsed = true;
      tryOpen();
    }, 15000);

    window.addEventListener('scroll', tryOpen, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', tryOpen);
    };
  }, [activeSection]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (location.pathname.startsWith('/courses')) {
      setIsCourseNavLoading(true);
      const timer = setTimeout(() => setIsCourseNavLoading(false), 180);
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const emailParam = searchParams.get('email');
    if (emailParam) {
      setAdmEmail(emailParam);
    }
  }, [location.search]);

  const setActiveSection = (section: 'home' | 'about' | 'faculty' | 'courses' | 'admissions' | 'results' | 'resources' | 'gallery' | 'contact' | 'store') => {
    if (section === 'home') navigate('/');
    else if (section === 'admissions') navigate('/enroll');
    else navigate(`/${section}`);
  };

  const handleERPClick = () => {
    if (currentUser) {
      if (currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN') {
        navigate('/admin/dashboard');
      } else if (currentUser.role === 'STUDENT') {
        navigate('/student/dashboard');
      } else if (currentUser.role === 'TEACHER') {
        navigate('/teacher/dashboard');
      } else if (currentUser.role === 'RECEPTIONIST') {
        navigate('/receptionist/dashboard');
      } else {
        navigate('/login');
      }
    } else {
      navigate('/login');
    }
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [galleryFilter, setGalleryFilter] = useState<string>('ALL');

  // Resource/Study Notes Hub Filter States
  const [resourcesSearch, setResourcesSearch] = useState('');
  const [resourcesSubject, setResourcesSubject] = useState('ALL');
  const [resourcesClass, setResourcesClass] = useState('ALL');
  const [resourcesCategory, setResourcesCategory] = useState('ALL');

  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newLandingMaterial, setNewLandingMaterial] = useState<{
    title: string;
    subject: string;
    class: string;
    category: 'NOTES' | 'QUESTION_PAPER';
    desc: string;
    file: string;
    fileData: string;
  }>({
    title: '',
    subject: 'Science',
    class: 'Class 10',
    category: 'NOTES',
    desc: '',
    file: '',
    fileData: ''
  });

  const filteredResources = (studyMaterials || []).filter((item) => {
    const matchSearch = resourcesSearch.trim() === '' || 
      item.title.toLowerCase().includes(resourcesSearch.toLowerCase()) || 
      item.desc.toLowerCase().includes(resourcesSearch.toLowerCase()) || 
      item.subject.toLowerCase().includes(resourcesSearch.toLowerCase());
    
    const matchSubject = resourcesSubject === 'ALL' || item.subject === resourcesSubject;
    const matchClass = resourcesClass === 'ALL' || item.class === resourcesClass;
    const matchCategory = resourcesCategory === 'ALL' || item.category === resourcesCategory;

    return matchSearch && matchSubject && matchClass && matchCategory;
  });

  // Contact/Inquiry states
  const [contactName, setContactName] = useState('');
  const [contactMobile, setContactMobile] = useState('');
  const [contactClass, setContactClass] = useState('Class 10');
  const [contactNotes, setContactNotes] = useState('');
  const [isContactSubmitting, setIsContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [isContactSubmitted, setIsContactSubmitted] = useState(false);

  // Admission Form States
  const [admName, setAdmName] = useState('');
  const [admFather, setAdmFather] = useState('');
  const [admMother, setAdmMother] = useState('');
  const [admDob, setAdmDob] = useState('2011-05-15');
  const [admGender, setAdmGender] = useState('Male');
  const [admClass, setAdmClass] = useState('Class 10');
  const [admPrevSchool, setAdmPrevSchool] = useState('');
  const [admMobile, setAdmMobile] = useState('');
  const [admWhatsapp, setAdmWhatsapp] = useState('');
  const [admParentMobile, setAdmParentMobile] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admAddress, setAdmAddress] = useState('');
  const [admAadhar, setAdmAadhar] = useState('');
  const [admBatch, setAdmBatch] = useState('Class 10 - Evening Stars');
  const [admTiming, setAdmTiming] = useState('04:00 PM - 06:30 PM');
  const [admPhotoUrl, setAdmPhotoUrl] = useState('');
  
  // Admission confirmation state
  const [generatedAdmId, setGeneratedAdmId] = useState<string | null>(null);
  const [isAdmLoading, setIsAdmLoading] = useState(false);
  const [admError, setAdmError] = useState<string | null>(null);

  // Google Form style troubleshooting state
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [supportName, setSupportName] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [supportMobile, setSupportMobile] = useState('');
  const [supportClass, setSupportClass] = useState('Class 10');
  const [supportErrorMsg, setSupportErrorMsg] = useState('');
  const [supportNotes, setSupportNotes] = useState('');
  const [isSupportSubmitting, setIsSupportSubmitting] = useState(false);
  const [supportSuccess, setSupportSuccess] = useState(false);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportName.trim() || !supportMobile.trim()) {
      alert("Please fill in the required fields (Student Name and Mobile Number).");
      return;
    }

    setIsSupportSubmitting(true);
    try {
      const response = await fetch("/api/support-tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "ENROLLMENT_SUPPORT",
          studentName: supportName.trim(),
          email: supportEmail.trim(),
          mobile: supportMobile.replace(/\D/g, ''),
          className: supportClass,
          errorMessage: supportErrorMsg || "Manual user failure report",
          notes: supportNotes
        })
      });
      const res = await response.json();
      if (res.status === "success") {
        setSupportSuccess(true);
      } else {
        alert(res.message || "Failed to submit report. Please try again.");
      }
    } catch (err: any) {
      console.error("Support form submit error:", err);
      alert("Error submitting support form. Please check your network and try again.");
    } finally {
      setIsSupportSubmitting(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    const cleanedMobile = contactMobile.replace(/\D/g, '');
    if (contactName.trim().length < 2) {
      setContactError('Please enter your full name.');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanedMobile)) {
      setContactError('Please enter a valid 10-digit mobile number.');
      return;
    }

    setIsContactSubmitting(true);
    try {
      const response = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'CONTACT_INQUIRY',
          studentName: contactName.trim(),
          mobile: cleanedMobile,
          className: contactClass,
          errorMessage: 'CONTACT_INQUIRY',
          notes: contactNotes.trim()
        })
      });
      const res = await response.json();
      if (!response.ok || res.status !== 'success') {
        throw new Error(res.message || 'Could not submit inquiry.');
      }
      setIsContactSubmitted(true);
      setContactName('');
      setContactMobile('');
      setContactNotes('');
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Network error. Please call or message us on WhatsApp.');
    } finally {
      setIsContactSubmitting(false);
    }
  };

  const handleAdmissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdmLoading(true);
    setAdmError(null);

    const sName = admName.trim();
    const sFather = admFather.trim();
    const sMother = admMother.trim();
    const sMobile = admMobile.trim();
    const sWhatsapp = admWhatsapp.trim();
    const sParentMobile = (admParentMobile || admWhatsapp || admMobile).trim();
    const sEmail = admEmail.trim();
    const sAddress = admAddress.trim();
    const sAadhar = admAadhar.trim();

    // 1. Data Length Validations
    if (sName.length < 2) {
      setAdmError("Student Name must be at least 2 characters long.");
      setIsAdmLoading(false);
      return;
    }
    if (sFather.length < 2) {
      setAdmError("Father's Name must be at least 2 characters long.");
      setIsAdmLoading(false);
      return;
    }
    if (sAddress.length < 2) {
      setAdmError("Please provide an address.");
      setIsAdmLoading(false);
      return;
    }

    // 2. 10-Digit Mobile Phone Validations
    const phoneRegex = /^[0-9]{10}$/;
    if (!phoneRegex.test(sMobile)) {
      setAdmError("Primary mobile number must be a valid 10-digit number.");
      setIsAdmLoading(false);
      return;
    }
    if (sWhatsapp && !phoneRegex.test(sWhatsapp)) {
      setAdmError("WhatsApp number must be a valid 10-digit number.");
      setIsAdmLoading(false);
      return;
    }

    // 3. Email Format Validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (sEmail && !emailRegex.test(sEmail)) {
      setAdmError("Please enter a valid student email address.");
      setIsAdmLoading(false);
      return;
    }

    // 4. Aadhar Card Number Format Validation
    if (sAadhar && sAadhar.length !== 12) {
      setAdmError("Aadhar Card Number must be exactly 12 digits long.");
      setIsAdmLoading(false);
      return;
    }

    try {
      const admId = await onAddAdmission({
        studentName: sName,
        fatherName: sFather,
        motherName: sMother,
        dob: admDob,
        gender: admGender,
        className: admClass,
        previousSchool: admPrevSchool || undefined,
        mobile: sMobile,
        whatsapp: sWhatsapp,
        parentMobile: sParentMobile,
        email: sEmail || undefined,
        address: sAddress,
        aadhar: sAadhar || undefined,
        preferredBatch: admBatch,
        preferredTiming: admTiming,
        photoUrl: admPhotoUrl || undefined
      });

      setGeneratedAdmId(admId);
    } catch (err: any) {
      console.error("[LandingPage] Admission Form Submission Failed:", err);
      setAdmError(err.message || "An error occurred while submitting the admission. Please try again.");
    } finally {
      setIsAdmLoading(false);
    }
  };

  const handleResetAdmissionForm = () => {
    setGeneratedAdmId(null);
    setAdmName('');
    setAdmFather('');
    setAdmMother('');
    setAdmPrevSchool('');
    setAdmMobile('');
    setAdmWhatsapp('');
    setAdmParentMobile('');
    setAdmEmail('');
    setAdmAddress('');
    setAdmAadhar('');
    setAdmPhotoUrl('');
    setAdmError(null);
  };

  // Static Facilities List
  const facilities = [
    { title: 'Interactive Smart Classrooms', desc: 'Syllabus topics explained using premium modern audio-visual visualization tools.', icon: Layers },
    { title: 'Small Batch Sizes (Max 25)', desc: 'Guarantees that each board aspirant gets personal, direct concept guidance.', icon: Users },
    { title: 'Doubt Clinics Rooms', desc: 'Daily post-class sessions with Priyanshu Sir to master difficult NCERT numerical tasks.', icon: BookOpen },
    { title: 'Bi-Weekly Assessment Logs', desc: 'Highly structure mock exam series mirroring authentic UP/CBSE board templates.', icon: FileText }
  ];

  return (
    <div id="landing-container" className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans transition-colors">
      {/* Modern Grouped Navigation Bar */}
      <Navbar
        activeSection={activeSection}
        setActiveSection={(sec) => {
          setActiveSection(sec as any);
          setGeneratedAdmId(null);
        }}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenSupportForm={() => setActiveSection('contact')}
      />

      {/* Main Dynamic View Switching Block */}
      <main className="flex-1">
        {/* VIEW 1: HOME (5-Section Editorial Layout) */}
        {activeSection === 'home' && (
          <div className="w-full max-w-full overflow-x-hidden space-y-0">
            <HeroSection
              onNavigateSection={(sec) => setActiveSection(sec as any)}
              onOpenCallbackDrawer={() => setIsCallbackDrawerOpen(true)}
            />

            <CoursesSection
              onSelectClassForAdmission={(cls) => {
                setAdmClass(cls);
                navigate('/enroll');
              }}
              onNavigateSection={(sec) => {
                if (sec.startsWith('courses/')) {
                  navigate(`/${sec}`);
                } else {
                  setActiveSection(sec as any);
                }
              }}
              onExploreCourse={(slug) => navigate(`/courses/${slug}`)}
            />

            <StudyMaterialShowcase
              studyMaterials={studyMaterials}
              onNavigateResources={() => navigate('/resources')}
            />

            <ToppersSection
              toppers={toppers}
              onNavigateResults={() => setActiveSection('results' as any)}
            />

            <TestimonialsSection
              testimonials={testimonials}
              onSubmitReview={onAddReview}
            />

            <ContactSection
              onNavigateSection={(sec) => setActiveSection(sec as any)}
              onOpenCallbackDrawer={() => setIsCallbackDrawerOpen(true)}
            />
          </div>
        )}

        {/* DEDICATED FACULTY & MENTORS PAGE */}
        {activeSection === 'faculty' && (
          <React.Suspense fallback={<div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">Loading faculty directory...</div>}>
            <FacultyPage
              teachers={teachers}
              founders={founders}
              onNavigateSection={(sec) => setActiveSection(sec as any)}
              onSelectClassForAdmission={(cls) => {
                setAdmClass(cls);
                navigate('/enroll');
              }}
            />
          </React.Suspense>
        )}

        {/* VIEW 2: ABOUT US */}
        {activeSection === 'about' && (
          <div className="mx-auto max-w-7xl px-4 py-12 space-y-16 animate-fade-in">
            {/* Mission Vision */}
            <div className="grid gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <span className="text-xs font-black uppercase text-brand-orange tracking-widest block mb-1">Our Foundation</span>
                <h3 className="font-display text-3xl font-black text-slate-800 dark:text-white">Nurturing Toppers in Pihani</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Sunshine Classes was established with a singular focus: to strip away the phobia of complex calculations and equations and make quality, concept-driven science and mathematics education accessible to every student in Pihani, Hardoi. We combine structured academic discipline with empathetic personal mentorship.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-blue-50/50 dark:bg-slate-900/40 p-4 border border-blue-100/50 dark:border-blue-950/50">
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase mb-1 flex items-center gap-1.5">
                      <GraduationCap className="text-brand-blue w-4 h-4" /> Our Mission
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">To build outstanding conceptual foundations in Math and Science, enabling students to conquer board exams effortlessly.</p>
                  </div>
                  <div className="rounded-xl bg-amber-50/50 dark:bg-slate-900/40 p-4 border border-amber-100/50 dark:border-amber-950/50">
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase mb-1 flex items-center gap-1.5">
                      <Award className="text-brand-orange w-4 h-4" /> Our Vision
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">To remain the gold-standard coaching brand in Hardoi district, celebrating academic merit year after year.</p>
                  </div>
                </div>
              </div>

              {/* Dynamic Quick Stat Box */}
              <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7">
                <h4 className="font-display font-bold text-xs text-amber-700 dark:text-amber-400 mb-4">Our Direct Impact Parameters</h4>
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                    <span className="block text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">10+ Years</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium mt-0.5">Academic Heritage</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                    <span className="block text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">98% Passed</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium mt-0.5">First Division Boards</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                    <span className="block text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">25:1 Max</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium mt-0.5">Student-Teacher Ratio</span>
                  </div>
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
                    <span className="block text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums">100% NCERT</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-medium mt-0.5">Pedagogic Fidelity</span>
                  </div>
                </div>
              </div>
            </div>

            {/* LEADERSHIP TEAM SECTION */}
            <LeadershipSection
              founders={founders}
              showExploreButton={true}
              onExploreFaculty={() => setActiveSection('faculty')}
            />
          </div>
        )}

        {/* VIEW 3: COURSES DIRECTORY & DEDICATED CLASS PAGES */}
        {activeSection === 'courses' && (() => {
          const isCourseClassPage = location.pathname.startsWith('/courses/class-');
          const currentClassSlug = isCourseClassPage ? location.pathname.replace('/courses/', '').trim().toLowerCase() : null;
          const currentCourse = currentClassSlug ? getCourseBySlug(currentClassSlug) : undefined;

          if (currentCourse) {
            return (
              <React.Suspense fallback={<div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">Loading course details...</div>}>
                <CourseDetailPage
                  isLoading={isCourseNavLoading}
                  course={currentCourse}
                  onNavigateSection={(sec) => {
                    if (sec.startsWith('courses/')) {
                      navigate(`/${sec}`);
                    } else {
                      setActiveSection(sec as any);
                    }
                  }}
                  onSelectClassForAdmission={(className) => {
                    setAdmClass(className);
                    navigate('/enroll');
                  }}
                  onExploreCourse={(slug) => navigate(`/courses/${slug}`)}
                />
              </React.Suspense>
            );
          }

          return (
            <React.Suspense fallback={<div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">Loading courses...</div>}>
              <CourseDirectoryPage
                isLoading={isCourseNavLoading}
                onExploreCourse={(slug) => navigate(`/courses/${slug}`)}
                onSelectClassForAdmission={(className) => {
                  setAdmClass(className);
                  navigate('/enroll');
                }}
                onNavigateSection={(sec) => {
                  if (sec.startsWith('courses/')) {
                    navigate(`/${sec}`);
                  } else {
                    setActiveSection(sec as any);
                  }
                }}
                onOpenCallbackDrawer={() => setIsCallbackDrawerOpen(true)}
              />
            </React.Suspense>
          );
        })()}

        {/* VIEW 4: ONLINE ADMISSIONS FORM */}
        {activeSection === 'admissions' && (
          <React.Suspense fallback={<div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">Loading admission form...</div>}>
            <AdmissionsPage
              admName={admName}
              setAdmName={setAdmName}
              admDob={admDob}
              setAdmDob={setAdmDob}
              admGender={admGender}
              setAdmGender={setAdmGender}
              admClass={admClass}
              setAdmClass={setAdmClass}
              admPrevSchool={admPrevSchool}
              setAdmPrevSchool={setAdmPrevSchool}
              admAadhar={admAadhar}
              setAdmAadhar={setAdmAadhar}
              admFather={admFather}
              setAdmFather={setAdmFather}
              admMother={admMother}
              setAdmMother={setAdmMother}
              admPhone={admMobile}
              setAdmPhone={setAdmMobile}
              admWhatsapp={admWhatsapp}
              setAdmWhatsapp={setAdmWhatsapp}
              admEmail={admEmail}
              setAdmEmail={setAdmEmail}
              admAddress={admAddress}
              setAdmAddress={setAdmAddress}
              admBatch={admBatch}
              setAdmBatch={setAdmBatch}
              admTiming={admTiming}
              setAdmTiming={setAdmTiming}
              admPhotoUrl={admPhotoUrl}
              setAdmPhotoUrl={setAdmPhotoUrl}
              generatedAdmId={generatedAdmId}
              handleAdmissionSubmit={handleAdmissionSubmit}
              subConfig={subConfig}
              onNavigateSection={(sec) => {
                if (sec.startsWith('courses/')) {
                  navigate(`/${sec}`);
                } else {
                  setActiveSection(sec as any);
                }
              }}
              resetForm={handleResetAdmissionForm}
              admError={admError}
              isAdmLoading={isAdmLoading}
            />
          </React.Suspense>
        )}

        {/* VIEW 5: UNIFIED RESULTS & ACADEMIC HONOR ROLL PAGE */}
        {activeSection === 'results' && (
          <React.Suspense fallback={<div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">Loading board results...</div>}>
            <ResultsPage
              toppers={toppers}
              testimonials={testimonials}
              onEnrollClick={(cls) => {
                if (cls) setAdmClass(cls);
                navigate('/enroll');
              }}
              onSubmitReview={onAddReview}
            />
          </React.Suspense>
        )}

        {/* VIEW: STUDY NOTES & RESOURCES HUB (Sprint 3 Study Material Portal) */}
        {activeSection === 'resources' && (
          <div className="animate-fade-in -mx-4 -my-12">
            <React.Suspense
              fallback={
                <div className="py-20 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
                  Loading study resources...
                </div>
              }
            >
              <PublicStudyMaterialPage
                currentUser={currentUser}
                onNavigateSection={(sec) => setActiveSection(sec as any)}
                cmsMaterials={studyMaterials}
                onOpenLoginModal={() => navigate('/login/student')}
                embeddedInLayout={true}
              />
            </React.Suspense>
          </div>
        )}


        {/* VIEW 6: CAMPUS GALLERY */}
        {activeSection === 'gallery' && (
          <div className="mx-auto max-w-7xl px-4 py-12 space-y-12">
            <div className="text-center max-w-xl mx-auto">
              <span className="text-xs font-black uppercase text-brand-orange tracking-widest block mb-1">Campus Life</span>
              <h3 className="font-display text-3xl font-black text-slate-800">Our Interactive Infrastructure</h3>
              <p className="text-xs text-slate-500 mt-1">Explore classroom environments, annual celebration events, and mock examinations halls.</p>
            </div>

            {/* Gallery Category Filter buttons */}
            <div className="flex flex-wrap gap-2 justify-center">
              {['ALL', 'CLASSROOM', 'EVENTS', 'RESULTS', 'ACTIVITIES'].map((cat) => (
                <button
                  key={cat}
                  id={`btn-gallery-filter-${cat.toLowerCase()}`}
                  onClick={() => setGalleryFilter(cat)}
                  className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-all ${
                    galleryFilter === cat ? 'bg-brand-blue text-white shadow' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Masonry image grid */}
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {gallery
                .filter((g) => galleryFilter === 'ALL' || g.category === galleryFilter)
                .map((g) => (
                  <div key={g.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-all group">
                    <div className="h-48 overflow-hidden bg-slate-100 relative">
                      <img src={g.imageUrl} alt={g.title} width={400} height={300} loading="lazy" decoding="async" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      <span className="absolute bottom-3 left-3 rounded bg-brand-blue/90 text-white text-[8px] font-black uppercase px-2 py-0.5 backdrop-blur-sm">
                        {g.category}
                      </span>
                    </div>
                    <div className="p-4">
                      <h4 className="text-xs font-bold text-slate-800 leading-snug">{g.title}</h4>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* VIEW 8: CONTACT US & INQUIRY */}
        {activeSection === 'contact' && (
          <div id="contact-page-container" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-12 space-y-6 sm:space-y-10">
            <header className="border-b border-slate-200 dark:border-slate-800 pb-4 sm:pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1.5 max-w-2xl">
                <p className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <MapPin size={14} className="shrink-0" />
                  <span>Contact &amp; Helpdesk</span>
                </p>
                <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                  Office &amp; Parent Inquiry Desk
                </h1>
                <p className="text-xs sm:text-[15px] text-slate-600 dark:text-slate-400">
                  Visit our Pihani campus, call directly, or send an inquiry below.
                </p>
              </div>
              <button
                id="btn-contact-page-quick-callback"
                type="button"
                onClick={() => setIsCallbackDrawerOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors cursor-pointer shrink-0 min-h-[40px] w-full sm:w-auto"
              >
                <Phone size={14} />
                <span>Request Quick Callback</span>
              </button>
            </header>

            <div className="grid gap-6 lg:gap-10 md:grid-cols-12 items-start">
              <div className="md:col-span-5 space-y-5">
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  <div className="p-4 flex items-start gap-3">
                    <MapPin className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={17} />
                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">Campus Address</p>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        Mohalla Mishrana, Opp. Subhash Park, Pihani, Hardoi, Uttar Pradesh 241406
                      </p>
                    </div>
                  </div>
                  <div className="p-4 flex items-start gap-3">
                    <Clock className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" size={17} />
                    <div className="space-y-0.5 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">Office Hours</p>
                      <p className="text-slate-600 dark:text-slate-400">10:00 AM – 7:00 PM · Monday to Sunday</p>
                    </div>
                  </div>
                </div>

                {/* Quick Connect Channels */}
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    id="link-contact-page-phone"
                    href="tel:+918707738284"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 hover:border-amber-400 p-3 transition-colors min-w-0"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 shrink-0">
                      <Phone size={15} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Call</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums truncate block">8707738284</span>
                    </div>
                  </a>

                  <a
                    id="link-contact-page-whatsapp"
                    href="https://wa.me/919161586254?text=Hello!%20I%20want%20to%20inquire%20about%20Sunshine%20Classes%20tuitions."
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 hover:border-emerald-400 p-3 transition-colors min-w-0"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0">
                      <WhatsAppIcon size={15} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">WhatsApp</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white tabular-nums truncate block">9161586254</span>
                    </div>
                  </a>

                  <a
                    id="link-contact-page-facebook"
                    href="https://facebook.com/sunshineclassespihani"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 hover:border-blue-400 p-3 transition-colors min-w-0"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-700 dark:text-blue-400 shrink-0">
                      <Facebook size={15} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Facebook</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">@sunshine...</span>
                    </div>
                  </a>

                  <a
                    id="link-contact-page-instagram"
                    href="https://instagram.com/sunshineclassespihani"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 hover:border-pink-400 p-3 transition-colors min-w-0"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-pink-500/10 text-pink-700 dark:text-pink-400 shrink-0">
                      <Instagram size={15} />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block">Instagram</span>
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">@sunshine...</span>
                    </div>
                  </a>
                </div>

                {/* Google Maps Embed */}
                <div className="rounded-xl border border-slate-200/80 dark:border-slate-800/80 overflow-hidden h-52 sm:h-60 bg-slate-100 dark:bg-slate-900 relative">
                  <iframe
                    title="Sunshine Classes Pihani Location Map"
                    src="https://maps.google.com/maps?q=Sunshine%20Classes,%20Pihani,%20Hardoi,%20Uttar%20Pradesh%20241406&t=&z=16&ie=UTF8&iwloc=&output=embed"
                    className="w-full h-full border-0"
                    allowFullScreen={true}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  ></iframe>
                  <a
                    id="link-contact-open-maps"
                    href="https://maps.app.goo.gl/Z7BuSwoBFkvghk5e8"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute top-2.5 right-2.5 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 text-[11px] font-semibold shadow-sm hover:border-amber-400 transition-colors"
                  >
                    <MapPin size={12} className="text-amber-600 dark:text-amber-400" />
                    <span>Open Maps</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>

              {/* Inquiry Form */}
              <div className="md:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-5 sm:p-7">
                <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                  Send an Inquiry
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 mb-5">
                  Ask about batch timings, monthly fees, or demo classes. Our desk will follow up shortly.
                </p>

                {!isContactSubmitted ? (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="contact-input-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Full Name
                        </label>
                        <input
                          id="contact-input-name"
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="e.g. Sanjay Singh"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500 min-h-[42px]"
                        />
                      </div>

                      <div>
                        <label htmlFor="contact-input-mobile" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Mobile Number
                        </label>
                        <input
                          id="contact-input-mobile"
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          value={contactMobile}
                          onChange={(e) => setContactMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit number"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500 tabular-nums min-h-[42px]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="contact-select-class" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Class
                      </label>
                      <select
                        id="contact-select-class"
                        value={contactClass}
                        onChange={(e) => setContactClass(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-amber-500 min-h-[42px]"
                      >
                        {['Class 10', 'Class 9', 'Class 8', 'Class 7', 'Class 6', 'Class 5', 'Class 4', 'Class 3', 'Class 2', 'Class 1'].map((cls) => (
                          <option key={cls} value={cls}>{cls}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="contact-ta-notes" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Message
                      </label>
                      <textarea
                        id="contact-ta-notes"
                        required
                        rows={4}
                        value={contactNotes}
                        onChange={(e) => setContactNotes(e.target.value)}
                        placeholder="Ask about batch availability, syllabus, or monthly fees..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-amber-500"
                      ></textarea>
                    </div>

                    {contactError && (
                      <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                        {contactError}
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-1">
                      <a
                        id="link-contact-form-whatsapp"
                        href={`https://wa.me/919161586254?text=${encodeURIComponent(`Hello! I want to inquire for ${contactClass}.${contactNotes ? ` ${contactNotes}` : ''}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline min-h-[38px]"
                      >
                        <WhatsAppIcon size={14} />
                        <span>Or message directly on WhatsApp</span>
                      </a>

                      <button
                        id="btn-contact-submit"
                        type="submit"
                        disabled={isContactSubmitting}
                        className="rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 px-6 py-2.5 text-sm font-semibold transition-colors cursor-pointer min-h-[42px]"
                      >
                        {isContactSubmitting ? 'Sending...' : 'Send Inquiry'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="text-center py-10 space-y-3">
                    <CheckCircle size={32} className="text-emerald-600 dark:text-emerald-400 mx-auto" />
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                      Inquiry received
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Thank you for reaching out. Our admission desk will contact you shortly.
                    </p>
                    <button
                      id="btn-contact-send-another"
                      type="button"
                      onClick={() => setIsContactSubmitted(false)}
                      className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      Send another message
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modular Redesigned Footer */}
      <Footer setActiveSection={setActiveSection} />

      {/* Sticky Mobile Bottom Navigation Bar */}
      <MobileBottomNav activeSection={activeSection} setActiveSection={setActiveSection} />

      {/* QUICK CALLBACK & WHATSAPP INQUIRY DRAWER */}
      <QuickInquiryDrawer
        isOpen={isCallbackDrawerOpen}
        onClose={() => setIsCallbackDrawerOpen(false)}
        defaultClass={admClass}
      />

      {/* CLASS 10 BOARD EXAM CRASH COURSE LAUNCH POP-UP */}
      <CrashCourseLaunchModal
        isOpen={isCrashCoursePopupOpen}
        onClose={handleCloseCrashCoursePopup}
      />

      {/* GOOGLE FORM-STYLE ENROLLMENT FAILURE REPORTING MODAL */}
      {showSupportForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" id="google-form-support-overlay">
          <div className="relative w-full max-w-2xl bg-[#f0ebf8] dark:bg-slate-950 rounded-2xl shadow-2xl border border-[#d1c4e9] overflow-hidden my-8 animate-in fade-in zoom-in duration-200 text-left">
            {/* Google Forms Top Purple Bar */}
            <div className="h-2.5 bg-[#673ab7]" id="gform-top-accent"></div>
            
            {/* Main Form Scroller */}
            <div className="p-4 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
              
              {/* Header card */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-3 relative">
                {/* Form header */}
                <h3 className="font-sans text-2xl font-normal text-slate-900 dark:text-white" id="gform-title">
                  Sunshine Classes - Enrollment Support Form
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed font-sans">
                  Did you encounter an error or failure while trying to submit your online enrollment? 
                  Please fill out this quick reporting form. Our administration team will review your details and manually initiate or repair your student record.
                </p>
                <div className="text-[10px] text-red-600 font-semibold border-t border-slate-100 dark:border-slate-800 pt-2.5 flex items-center gap-1">
                  <span>*</span> Indicates required question
                </div>
                
                <button
                  id="btn-close-support-form-top"
                  type="button"
                  onClick={() => setShowSupportForm(false)}
                  className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer text-sm font-bold p-1"
                >
                  ✕
                </button>
              </div>

              {supportSuccess ? (
                /* SUCCESS RESPONSE CARD */
                <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-8 shadow-sm text-left space-y-5">
                  <h4 className="font-sans text-xl font-normal text-slate-900 dark:text-white">
                    Enrollment Support Form
                  </h4>
                  <div className="text-xs text-slate-700 dark:text-slate-300 space-y-1 font-sans">
                    <p className="font-semibold text-emerald-600 dark:text-emerald-400">✓ Your response has been recorded.</p>
                    <p className="text-slate-500 mt-2 leading-relaxed">
                      Thank you for reporting this issue. Our administrative staff will review your case immediately and contact you at the mobile number provided.
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex gap-3">
                    <button
                      id="btn-support-form-submit-another"
                      type="button"
                      onClick={() => setSupportSuccess(false)}
                      className="text-xs text-[#673ab7] hover:underline font-bold cursor-pointer bg-transparent border-0 p-0"
                    >
                      Submit another response
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      id="btn-support-form-close-success"
                      type="button"
                      onClick={() => setShowSupportForm(false)}
                      className="text-xs text-slate-500 hover:underline font-bold cursor-pointer bg-transparent border-0 p-0"
                    >
                      Close Window
                    </button>
                  </div>
                </div>
              ) : (
                /* INPUT CARDS FORM */
                <form onSubmit={handleSupportSubmit} className="space-y-4">
                  
                  {/* Candidate Name Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Candidate's Full Name <span className="text-red-500">*</span>
                    </label>
                    <p className="text-[10px] text-slate-400">Please write the student's legal name used in the enrollment attempt.</p>
                    <input
                      type="text"
                      required
                      id="gform-input-name"
                      value={supportName}
                      onChange={(e) => setSupportName(e.target.value)}
                      placeholder="Your answer"
                      className="w-full max-w-md border-b-2 border-slate-200 dark:border-slate-700 bg-transparent py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7] transition-all font-sans"
                    />
                  </div>

                  {/* Contact Number Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Contact Phone / WhatsApp Number <span className="text-red-500">*</span>
                    </label>
                    <p className="text-[10px] text-slate-400">Where can our support panel contact you to coordinate?</p>
                    <input
                      type="tel"
                      required
                      id="gform-input-phone"
                      value={supportMobile}
                      onChange={(e) => setSupportMobile(e.target.value)}
                      placeholder="Your answer"
                      className="w-full max-w-md border-b-2 border-slate-200 dark:border-slate-700 bg-transparent py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7] transition-all font-sans"
                    />
                  </div>

                  {/* Email Address Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Correspondence Email Address
                    </label>
                    <p className="text-[10px] text-slate-400">Optional. Enter if you wish to receive credentials copy via email.</p>
                    <input
                      type="email"
                      id="gform-input-email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                      placeholder="Your answer"
                      className="w-full max-w-md border-b-2 border-slate-200 dark:border-slate-700 bg-transparent py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7] transition-all font-sans"
                    />
                  </div>

                  {/* Class Applying Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Academic Class Group <span className="text-red-500">*</span>
                    </label>
                    <select
                      id="gform-select-class"
                      value={supportClass}
                      onChange={(e) => setSupportClass(e.target.value)}
                      className="w-full max-w-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7]"
                    >
                      <option value="Class 10">Class 10</option>
                      <option value="Class 9">Class 9</option>
                      <option value="Classes 5 to 8">Classes 5 to 8</option>
                      <option value="Classes 1 to 4">Classes 1 to 4</option>
                    </select>
                  </div>

                  {/* Error Message Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Error Message / Failure Reason
                    </label>
                    <p className="text-[10px] text-slate-400">Optional. Describe the specific error or paste any warning text displayed.</p>
                    <textarea
                      id="gform-input-error"
                      rows={2}
                      value={supportErrorMsg}
                      onChange={(e) => setSupportErrorMsg(e.target.value)}
                      placeholder="Your answer"
                      className="w-full border-b-2 border-slate-200 dark:border-slate-700 bg-transparent py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7] transition-all font-sans resize-none"
                    />
                  </div>

                  {/* Additional Remarks Card */}
                  <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-2 text-left">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-slate-100 font-sans">
                      Additional Remarks / Help Notes
                    </label>
                    <p className="text-[10px] text-slate-400">Any other details you would like to submit to our administrative team.</p>
                    <textarea
                      id="gform-input-notes"
                      rows={2}
                      value={supportNotes}
                      onChange={(e) => setSupportNotes(e.target.value)}
                      placeholder="Your answer"
                      className="w-full border-b-2 border-slate-200 dark:border-slate-700 bg-transparent py-2 text-xs text-slate-800 dark:text-slate-100 outline-none focus:border-[#673ab7] transition-all font-sans resize-none"
                    />
                  </div>

                  {/* Actions footer */}
                  <div className="flex justify-between items-center pt-2">
                    <button
                      id="btn-gform-clear"
                      type="button"
                      onClick={() => {
                        setSupportName('');
                        setSupportEmail('');
                        setSupportMobile('');
                        setSupportErrorMsg('');
                        setSupportNotes('');
                      }}
                      className="text-xs text-[#673ab7] hover:bg-[#673ab7]/5 px-4 py-2 rounded-lg font-bold transition-all cursor-pointer bg-transparent border-0"
                    >
                      Clear form
                    </button>
                    
                    <div className="flex items-center gap-3">
                      <button
                        id="btn-gform-cancel"
                        type="button"
                        onClick={() => setShowSupportForm(false)}
                        className="rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 px-4 py-2 text-xs font-bold transition-all cursor-pointer bg-transparent border-0"
                      >
                        Cancel
                      </button>
                      <button
                        id="btn-gform-submit"
                        type="submit"
                        disabled={isSupportSubmitting}
                        className="rounded-lg bg-[#673ab7] hover:bg-[#5e35b1] text-white px-5 py-2 text-xs font-bold shadow-md transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {isSupportSubmitting ? (
                          <>
                            <span className="h-3 w-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                            Submitting...
                          </>
                        ) : (
                          "Submit"
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
            <div className="bg-[#f0ebf8] dark:bg-slate-900 py-3.5 px-6 border-t border-slate-200 dark:border-slate-800 text-[10px] text-slate-500 flex justify-between items-center">
              <span>This form was created inside Sunshine Classes Support Desk.</span>
              <span className="font-bold font-sans">Google Forms Style</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function ReviewForm({ onSubmitReview }: { onSubmitReview: (review: Omit<Testimonial, 'id'>) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<'PARENT' | 'STUDENT'>('STUDENT');
  const [rating, setRating] = useState(5);
  const [content, setContent] = useState('');
  const [customPhoto, setCustomPhoto] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !content.trim()) {
      alert('Please fill in your name and review message.');
      return;
    }
    onSubmitReview({
      name: name.trim(),
      role,
      rating,
      content: content.trim(),
      avatarUrl: customPhoto || (role === 'STUDENT' 
        ? 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=60' 
        : 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&auto=format&fit=crop&q=60')
    });
    setSubmitted(true);
    setName('');
    setContent('');
    setCustomPhoto('');
    setTimeout(() => {
      setSubmitted(false);
      setIsOpen(false);
    }, 2500);
  };

  if (!isOpen) {
    return (
      <button
        id="btn-open-review-form"
        onClick={() => setIsOpen(true)}
        className="rounded-xl bg-brand-orange hover:bg-brand-orange/90 text-white text-xs font-bold px-5 py-2.5 shadow-sm transition-all cursor-pointer"
      >
        Write a Review
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="text-left space-y-4 mt-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
      {submitted ? (
        <div className="text-center py-6 space-y-2">
          <span className="text-2xl">🎉</span>
          <h5 className="font-bold text-xs text-green-600">Review Submitted Successfully!</h5>
          <p className="text-[10px] text-slate-500">Thank you for your feedback. Your review has been added to our public page!</p>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">Your Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g., Ramesh Kumar"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs focus:ring-1 focus:ring-brand-blue outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">Your Role</label>
              <select
                value={role}
                onChange={e => setRole(e.target.value as any)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs focus:ring-1 focus:ring-brand-blue outline-none"
              >
                <option value="STUDENT">Student</option>
                <option value="PARENT">Parent</option>
              </select>
            </div>
          </div>

          <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-3 bg-slate-50/50 dark:bg-slate-900/50">
            <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1.5">Your Photo (Optional)</label>
            <div className="flex gap-3 items-center">
              {customPhoto && (
                <img src={customPhoto} alt="Reviewer preview" width={36} height={36} loading="lazy" decoding="async" className="h-9 w-9 rounded-full object-cover border border-slate-200" />
              )}
              <div className="relative border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-center flex-1 flex items-center justify-center cursor-pointer">
                <input
                  type="file"
                  id="landing-review-photo-picker"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0];
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setCustomPhoto(reader.result as string);
                      };
                      reader.readAsDataURL(f);
                    }
                  }}
                />
                <label htmlFor="landing-review-photo-picker" className="cursor-pointer flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <Upload size={13} className="text-slate-400" />
                  <span className="font-bold text-brand-blue hover:underline">Choose Photo</span>
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">Rating</label>
            <div className="flex gap-1.5 items-center">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  className="text-amber-400 hover:scale-115 transition-transform cursor-pointer"
                >
                  <Star size={18} fill={star <= rating ? "currentColor" : "none"} />
                </button>
              ))}
              <span className="text-[10px] font-bold text-slate-500 ml-2">({rating} Stars)</span>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-extrabold uppercase text-slate-500 mb-1">Your Review / Message</label>
            <textarea
              required
              rows={3}
              value={content}
              onChange={e => setContent(e.target.value)}
              placeholder="Tell other parents and students about your experience at Sunshine Classes..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs focus:ring-1 focus:ring-brand-blue outline-none resize-none"
            />
          </div>

          <div className="flex gap-2 justify-end pt-2">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-brand-blue text-white px-4 py-1.5 text-xs font-bold hover:bg-brand-blue-hover cursor-pointer shadow-sm"
            >
              Submit Review
            </button>
          </div>
        </>
      )}
    </form>
  );
}

