/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { SEOHead } from '../SEOHead';
import { UNIVERSAL_COURSES } from '../../data/coursesData';
import { 
  FileText, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  ArrowRight, 
  Phone, 
  HelpCircle, 
  User, 
  Calendar, 
  Building2, 
  CreditCard, 
  Award,
  ChevronRight,
  Download,
  Printer,
  Check,
  AlertCircle
} from 'lucide-react';
import { CloudinaryUpload } from '../CloudinaryUpload';

interface AdmissionsPageProps {
  admName: string;
  setAdmName: (v: string) => void;
  admDob: string;
  setAdmDob: (v: string) => void;
  admGender: string;
  setAdmGender: (v: string) => void;
  admClass: string;
  setAdmClass: (v: string) => void;
  admPrevSchool: string;
  setAdmPrevSchool: (v: string) => void;
  admAadhar: string;
  setAdmAadhar: (v: string) => void;
  admFather: string;
  setAdmFather: (v: string) => void;
  admMother: string;
  setAdmMother: (v: string) => void;
  admPhone: string;
  setAdmPhone: (v: string) => void;
  admWhatsapp: string;
  setAdmWhatsapp: (v: string) => void;
  admEmail?: string;
  setAdmEmail?: (v: string) => void;
  admAddress: string;
  setAdmAddress: (v: string) => void;
  admBatch: string;
  setAdmBatch: (v: string) => void;
  admTiming: string;
  setAdmTiming: (v: string) => void;
  admPhotoUrl: string;
  setAdmPhotoUrl: (v: string) => void;
  generatedAdmId: string | null;
  handleAdmissionSubmit: (e: React.FormEvent) => void;
  subConfig: any;
  onNavigateSection: (sec: string) => void;
  resetForm?: () => void;
  admError?: string | null;
  isAdmLoading?: boolean;
}

export const AdmissionsPage: React.FC<AdmissionsPageProps> = ({
  admName,
  setAdmName,
  admDob,
  setAdmDob,
  admGender,
  setAdmGender,
  admClass,
  setAdmClass,
  admPrevSchool,
  setAdmPrevSchool,
  admAadhar,
  setAdmAadhar,
  admFather,
  setAdmFather,
  admMother,
  setAdmMother,
  admPhone,
  setAdmPhone,
  admWhatsapp,
  setAdmWhatsapp,
  admEmail = '',
  setAdmEmail,
  admAddress,
  setAdmAddress,
  admBatch,
  setAdmBatch,
  admTiming,
  setAdmTiming,
  admPhotoUrl,
  setAdmPhotoUrl,
  generatedAdmId,
  handleAdmissionSubmit,
  subConfig,
  onNavigateSection,
  resetForm,
  admError,
  isAdmLoading
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeFaq, setActiveFaq] = useState<number | null>(0);

  const searchParams = new URLSearchParams(location.search);
  const isUnregisteredGoogle = searchParams.get('notice') === 'unregistered_google';
  const queryEmail = searchParams.get('email') || '';

  useEffect(() => {
    if (queryEmail && setAdmEmail && !admEmail) {
      setAdmEmail(queryEmail);
    }
  }, [queryEmail, setAdmEmail, admEmail]);

  const getAdmissionsSeo = () => {
    const p = location.pathname.toLowerCase();
    if (p.includes('/process')) {
      return {
        title: 'Step-by-Step Admission Process | Sunshine Classes Pihani',
        desc: 'Learn about the 3-step admission process for Class 6 to 10 at Sunshine Classes Pihani.'
      };
    }
    if (p.includes('/apply')) {
      return {
        title: 'Online Admission Application Form | Sunshine Classes Pihani',
        desc: 'Apply online in under 2 minutes for Academic Session 2026-27 at Sunshine Classes Pihani.'
      };
    }
    if (p.includes('/fees')) {
      return {
        title: 'Fee Structure & Payment Policies | Sunshine Classes Pihani',
        desc: 'View affordable monthly fee details, payment schedules, and policies for Class 6-10 tuition.'
      };
    }
    if (p.includes('/scholarships')) {
      return {
        title: 'Scholarships & Merit Concessions | Sunshine Classes Pihani',
        desc: 'Explore merit-based fee concessions and scholarship opportunities at Sunshine Classes Pihani.'
      };
    }
    if (p.includes('/faq')) {
      return {
        title: 'Admissions Frequently Asked Questions | Sunshine Classes Pihani',
        desc: 'Get answers to common parent questions about admissions, batch timings, and diagnostic tests.'
      };
    }
    return {
      title: 'Admissions Hub | Sunshine Classes Pihani',
      desc: 'Enroll your child at Sunshine Classes Pihani. Admissions open for Class 6 to 10 tuition batches.'
    };
  };

  const seo = getAdmissionsSeo();

  const admissionSteps = [
    { num: '01', title: 'Submit Online Application', desc: 'Fill student & parent profile in under 2 minutes.' },
    { num: '02', title: 'Get Instant Registration ID', desc: 'Receive digital admission slip with tracking ID.' },
    { num: '03', title: 'Campus Verification & Seat Lock', desc: 'Visit Pihani campus with documents to finalize batch timing.' }
  ];

  const requiredDocuments = [
    'Student Passport Size Photo (Digital upload or 2 physical copies)',
    '12-Digit Student Aadhar Card Number / Copy',
    'Previous Academic Year Marksheet / Report Card',
    'Parent Active Contact Mobile Number for WhatsApp Attendance Alerts'
  ];

  const faqs = [
    {
      q: 'Is there an entrance test for Class 6 to 10 admissions?',
      a: 'We conduct a friendly diagnostic assessment to gauge your child’s baseline in Science and Math so we can place them in the most suitable batch.'
    },
    {
      q: 'When do classes start after online registration?',
      a: 'Once your registration ID is generated, you can attend 3 trial classes immediately from the next working day while document verification is completed.'
    },
    {
      q: 'Can fees be paid monthly or quarterly?',
      a: 'Yes, we offer flexible monthly, quarterly, half-yearly, and annual fee payment options with zero registration overheads.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-16">
      <SEOHead title={seo.title} description={seo.desc} />
      
      {/* 1. ADMISSIONS HERO HEADER */}
      <section className="bg-white dark:bg-slate-950 pt-6 sm:pt-10 pb-6 sm:pb-10 border-b border-slate-200 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
              Academic Session 2026–27 Admissions Open
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
              Secure Your Child&apos;s Seat at Sunshine Classes
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Apply online for Classes 1 to 10 tuition batches in Pihani, Hardoi. Direct admission with zero hidden registration charges.
            </p>
          </div>

          {/* Admission Process Steps Bar */}
          <div className="grid sm:grid-cols-3 gap-3 pt-1">
            {admissionSteps.map((step, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-amber-700 dark:text-amber-400 tabular-nums">Step {step.num}</span>
                  <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="font-display font-bold text-xs sm:text-sm text-slate-900 dark:text-white">{step.title}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. MAIN APPLICATION CONTENT AREA */}
      <section className="py-12 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Form or Confirmation Card (8 Cols) */}
        <div className="lg:col-span-8 space-y-8">
          
          {generatedAdmId ? (
            /* DIGITAL ADMISSION SLIP (CONFIRMATION STATE) */
            <div id="card-admission-confirmation" className="rounded-3xl border border-emerald-500/30 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl space-y-6">
              
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-6 text-center sm:text-left">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-black flex items-center justify-center">
                    <Check size={28} />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider">Application Received</span>
                    <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white">Admission Registration Complete</h2>
                  </div>
                </div>
                
                <div className="bg-slate-100 dark:bg-slate-800 p-3 rounded-2xl text-center">
                  <span className="text-[10px] text-slate-400 uppercase font-bold block">Application ID</span>
                  <span className="font-display font-black text-amber-600 dark:text-amber-400 text-lg">{generatedAdmId}</span>
                </div>
              </div>

              {/* Summary Details Box */}
              <div className="grid sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2">
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Student Details</p>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">{admName || 'Registered Student'}</p>
                  <p className="text-slate-500">Applied Class: <span className="font-bold text-slate-800 dark:text-slate-200">{admClass}</span></p>
                  <p className="text-slate-500">Allocated Batch: <span className="font-bold text-slate-800 dark:text-slate-200">{admBatch}</span></p>
                  <p className="text-slate-500">Timings: <span className="font-bold text-slate-800 dark:text-slate-200">{admTiming}</span></p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-2">
                  <p className="text-slate-400 font-bold uppercase text-[10px]">Parent & Contact Info</p>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">Father: {admFather || 'Parent'}</p>
                  <p className="text-slate-500">Contact Number: <span className="font-bold text-slate-800 dark:text-slate-200">{admPhone}</span></p>
                  <p className="text-slate-500">WhatsApp Number: <span className="font-bold text-slate-800 dark:text-slate-200">{admWhatsapp}</span></p>
                  <p className="text-slate-500">Aadhar: <span className="font-bold text-slate-800 dark:text-slate-200">{admAadhar || 'Submitted'}</span></p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-900 dark:text-amber-300 space-y-1">
                <p className="font-bold">Next Steps for Parent:</p>
                <p>1. Please visit Sunshine Classes campus opposite Subhash Park in Pihani within 3 days.</p>
                <p>2. Bring 2 passport photos and previous report card to lock your batch seat.</p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  id="btn-open-full-admission-success-page"
                  type="button"
                  onClick={() => {
                    navigate(`/admissions/success?id=${generatedAdmId}&name=${encodeURIComponent(admName)}&class=${encodeURIComponent(admClass)}&batch=${encodeURIComponent(admBatch)}&phone=${encodeURIComponent(admPhone)}&father=${encodeURIComponent(admFather)}`);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-sm transition-all"
                >
                  <CheckCircle2 size={15} />
                  <span>Open Official Slip Page →</span>
                </button>

                <button
                  id="btn-print-admission-slip"
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-950 dark:bg-amber-500 text-white dark:text-slate-950 font-bold text-xs flex items-center gap-2 cursor-pointer"
                >
                  <Printer size={15} />
                  <span>Print Digital Slip</span>
                </button>

                {resetForm && (
                  <button
                    id="btn-new-admission-app"
                    type="button"
                    onClick={resetForm}
                    className="px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Submit Another Application
                  </button>
                )}
              </div>

            </div>
          ) : (
            /* ONLINE ADMISSION FORM */
            <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
              
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <span className="text-xs font-black uppercase text-amber-600 dark:text-amber-400 tracking-wider">Online Registration</span>
                <h2 className="font-display font-black text-2xl text-slate-900 dark:text-white">
                  Student Enrolment Form 2026-27
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Fill in student information carefully. Form generates an instant digital application ID.
                </p>
              </div>

              {isUnregisteredGoogle && (
                <div id="banner-unregistered-google" className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-4 flex items-start gap-3 text-left">
                  <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200">Google Account Not Yet Enrolled</h4>
                    <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
                      The account <strong className="font-mono text-amber-950 dark:text-amber-100">{queryEmail || admEmail || 'your Google account'}</strong> is not currently registered as an active student or staff member at Sunshine Classes. Submit your enrolment inquiry below to get started!
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleAdmissionSubmit} className="space-y-6">
                
                {/* 1. STUDENT IDENTITY */}
                <div className="space-y-4">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1">
                    1. Student Personal Information
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <CloudinaryUpload
                        id="adm-photo-picker"
                        folder="students"
                        cloudName={subConfig.cloudinaryCloudName}
                        uploadPreset={subConfig.cloudinaryUploadPreset}
                        apiKey={subConfig.cloudinaryApiKey}
                        maxSizeMB={subConfig.cloudinaryMaxFileSize}
                        initialUrl={admPhotoUrl}
                        onUploadSuccess={(url) => setAdmPhotoUrl(url)}
                        onFileDeleted={() => setAdmPhotoUrl('')}
                        allowedTypes={['jpg', 'jpeg', 'png', 'webp']}
                        label="Student Passport Photo (Optional Upload)"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Student Full Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="adm-input-name"
                        type="text"
                        required
                        value={admName}
                        onChange={(e) => setAdmName(e.target.value)}
                        placeholder="e.g. Rahul Verma"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Date of Birth <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="adm-input-dob"
                        type="date"
                        required
                        value={admDob}
                        onChange={(e) => setAdmDob(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Gender
                      </label>
                      <select
                        id="adm-select-gender"
                        value={admGender}
                        onChange={(e) => setAdmGender(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Class Seeking Admission <span className="text-rose-500">*</span>
                      </label>
                      <select
                        id="adm-select-class"
                        value={admClass}
                        onChange={(e) => {
                          const selectedClass = e.target.value;
                          setAdmClass(selectedClass);
                          const course = UNIVERSAL_COURSES.find(c => c.className === selectedClass);
                          if (course) {
                            setAdmBatch(`${course.className} - ${course.badge}`);
                            setAdmTiming(course.timing);
                          }
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      >
                        {UNIVERSAL_COURSES.map(course => (
                          <option key={course.id} value={course.className}>
                            {course.className} ({course.badge}) — {course.monthlyFeeFormatted}/mo
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Previous School Name
                      </label>
                      <input
                        id="adm-input-prev-school"
                        type="text"
                        value={admPrevSchool}
                        onChange={(e) => setAdmPrevSchool(e.target.value)}
                        placeholder="Name of current/previous school..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        12-Digit Student Aadhar Number
                      </label>
                      <input
                        id="adm-input-aadhar"
                        type="text"
                        maxLength={12}
                        value={admAadhar}
                        onChange={(e) => setAdmAadhar(e.target.value.replace(/\D/g, ''))}
                        placeholder="12 digit number..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. PARENTAL & CONTACT DETAILS */}
                <div className="space-y-4">
                  <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-1">
                    2. Parent & Communication Details
                  </h3>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Father's Name <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="adm-input-father"
                        type="text"
                        required
                        value={admFather}
                        onChange={(e) => setAdmFather(e.target.value)}
                        placeholder="Father full name..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Mother's Name
                      </label>
                      <input
                        id="adm-input-mother"
                        type="text"
                        value={admMother}
                        onChange={(e) => setAdmMother(e.target.value)}
                        placeholder="Mother full name..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Primary Mobile Phone <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="adm-input-phone"
                        type="tel"
                        required
                        maxLength={10}
                        value={admPhone}
                        onChange={(e) => setAdmPhone(e.target.value.replace(/\D/g, ''))}
                        placeholder="10-digit mobile number..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        WhatsApp Number for Reports <span className="text-rose-500">*</span>
                      </label>
                      <input
                        id="adm-input-whatsapp"
                        type="tel"
                        required
                        maxLength={10}
                        value={admWhatsapp}
                        onChange={(e) => setAdmWhatsapp(e.target.value.replace(/\D/g, ''))}
                        placeholder="WhatsApp contact number..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Student / Guardian Email Address (For Google Sign-In & Notices)
                      </label>
                      <input
                        id="adm-input-email"
                        type="email"
                        value={admEmail}
                        onChange={(e) => setAdmEmail && setAdmEmail(e.target.value)}
                        placeholder="e.g. student@gmail.com..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Residential Address in Pihani/Hardoi <span className="text-rose-500">*</span>
                      </label>
                      <textarea
                        id="adm-textarea-address"
                        rows={2}
                        required
                        value={admAddress}
                        onChange={(e) => setAdmAddress(e.target.value)}
                        placeholder="Enter full locality address..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-amber-500 focus:bg-white dark:focus:bg-slate-800 resize-none"
                      />
                    </div>
                  </div>
                </div>

                {/* ERROR ALERT */}
                {admError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                    <span>{admError}</span>
                  </div>
                )}

                {/* SUBMIT BUTTON */}
                <div className="pt-2">
                  <button
                    id="btn-submit-admission-form"
                    type="submit"
                    disabled={isAdmLoading}
                    className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 active:scale-[0.98] text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                  >
                    <span>{isAdmLoading ? 'Generating Application ID...' : 'Generate Admission Application ID'}</span>
                    <ArrowRight size={16} />
                  </button>
                  <p className="text-[10px] text-slate-400 text-center mt-2">
                    🔒 No payment required now. Your registration reserves a seat queue spot.
                  </p>
                </div>

              </form>

            </div>
          )}

        </div>

        {/* Right Information & Requirements Column (4 Cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Required Documents Card */}
          <div className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4 shadow-sm">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <FileText size={18} />
              <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">Required Documents</h3>
            </div>
            
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bring these items when visiting campus to lock student seat:
            </p>

            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              {requiredDocuments.map((doc, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0 mt-0.5" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Campus Helpline & Address Card */}
          <div className="p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Campus Admissions Desk</p>
            
            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">Need Personal Guidance?</h3>
            
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Visit our counseling center directly or speak with our admission desk for course recommendations.
            </p>

            <div className="pt-3 space-y-2 text-xs border-t border-slate-100 dark:border-slate-800">
              <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Building2 size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Subhash Park Road, Pihani, Hardoi</span>
              </p>
              <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Phone size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <a href="tel:8707738284" className="font-bold text-amber-700 dark:text-amber-400 hover:underline tabular-nums">8707738284</a>
              </p>
            </div>
          </div>

          {/* Admission FAQs Accordion */}
          <div className="p-6 rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3 shadow-sm">
            <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white">Admission FAQs</h3>
            
            <div className="space-y-2 pt-1">
              {faqs.map((faq, idx) => (
                <div key={idx} className="border-b border-slate-100 dark:border-slate-800 pb-2">
                  <button
                    id={`btn-adm-faq-${idx}`}
                    type="button"
                    onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
                    className="w-full text-left font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between cursor-pointer py-1"
                  >
                    <span>{faq.q}</span>
                    <ChevronRight size={14} className={`transition-transform ${activeFaq === idx ? 'rotate-90 text-amber-500' : 'text-slate-400'}`} />
                  </button>
                  {activeFaq === idx && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {faq.a}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

      </section>

    </div>
  );
};
