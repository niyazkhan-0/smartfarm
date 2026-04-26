'use client';

import { useState, useEffect, useCallback, FormEvent } from 'react';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { MapPin, Mail, Phone, Send, CheckCircle, AlertCircle, X } from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

export default function Contact() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load user data from localStorage on mount (client-side only to prevent hydration errors)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedName = localStorage.getItem('userName');
    const storedEmail = localStorage.getItem('userEmail');
    if (storedName || storedEmail) {
      setFormData(prev => ({
        ...prev,
        name: storedName ?? prev.name,
        email: storedEmail ?? prev.email
      }));
    }
  }, []);

  const clearConfirm = useCallback(() => setConfirmMessage(null), []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (confirmMessage) clearConfirm();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setConfirmMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/user_messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim() || undefined,
          user_email: formData.email.trim(),
          subject: formData.subject.trim() || undefined,
          message: formData.message.trim()
        })
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const errorText = data?.error || `Something went wrong (${res.status}). Please try again.`;
        setConfirmMessage({ type: 'error', text: errorText });
        return;
      }

      setConfirmMessage({
        type: 'success',
        text: "Message sent successfully! We'll get back to you soon."
      });
      setFormData(prev => ({ ...prev, subject: '', message: '' }));
    } catch (err) {
      setConfirmMessage({
        type: 'error',
        text: 'Network error. Please check your connection and try again.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Framer Motion Variants
  const fadeUp = {
    hidden: { opacity: 0, y: 40 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' as const } }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center pt-24 pb-12 font-sans overflow-hidden">
      
      {/* Background Image & Dark Overlay */}
      <div className="absolute inset-0 z-0">
        <Image 
          src="https://imgs.search.brave.com/71wijYwNMhokCxco2x_Jmy-iOMoZcpOTy9ijXul5JlI/rs:fit:860:0:0:0/g:ce/aHR0cHM6Ly9zdGF0/aWMudmVjdGVlenku/Y29tL3N5c3RlbS9y/ZXNvdXJjZXMvdGh1/bWJuYWlscy8wNzQv/ODA5LzMwNy9zbWFs/bC9hLWxhcmdlLWdy/ZWVuaG91c2Utd2l0/aC1ncmVlbi1wbGFu/dHMtZ3Jvd2luZy1p/bnNpZGUtcGhvdG8u/anBn" 
          alt="Greenhouse Background"
          fill
          className="object-cover"
          priority
        />
        {/* Darker overlay for better text readability */}
        <div className="absolute inset-0 bg-gray-900/70 backdrop-blur-[2px]"></div>
      </div>

      {/* Main Content Container */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header */}
        <motion.div 
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="text-center mb-12"
        >
          <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4 tracking-tight drop-shadow-lg">
            Contact Us
          </h1>
          <p className="text-lg text-gray-200 max-w-2xl mx-auto drop-shadow-md">
            Have questions about Smart GreenHouse? We're here to help you optimize your farm.
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-8 lg:gap-12 items-start">
          
          {/* Left Column: Contact Information (Glassmorphism) */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="lg:col-span-2 bg-white/10 backdrop-blur-md border border-white/20 p-8 rounded-3xl shadow-2xl"
          >
            <h2 className="text-2xl font-bold text-white mb-8">Get in Touch</h2>
            
            <div className="space-y-8">
              {/* Location */}
              <div className="flex items-start gap-4 group">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/40 transition-colors">
                  <MapPin className="text-emerald-400 w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-emerald-400 font-semibold mb-1">Location</h3>
                  <p className="text-gray-200 leading-relaxed">India<br/>Porvorim, Goa</p>
                </div>
              </div>

              {/* Email (Click to open mail app) */}
              <a href="mailto:smartfarm@example.com" className="flex items-start gap-4 group cursor-pointer hover:-translate-y-1 transition-transform">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/40 transition-colors">
                  <Mail className="text-emerald-400 w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-emerald-400 font-semibold mb-1">Email</h3>
                  <p className="text-gray-200">smartfarm@example.com</p>
                </div>
              </a>

              {/* Phone (Click to call) */}
              <a href="tel:+919876543210" className="flex items-start gap-4 group cursor-pointer hover:-translate-y-1 transition-transform">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-500/40 transition-colors">
                  <Phone className="text-emerald-400 w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-emerald-400 font-semibold mb-1">Phone</h3>
                  <p className="text-gray-200">+91 98765 43210</p>
                </div>
              </a>
            </div>
          </motion.div>

          {/* Right Column: Contact Form (Glassmorphism) */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="lg:col-span-3 bg-white/10 backdrop-blur-md border border-white/20 p-8 rounded-3xl shadow-2xl"
          >
            <h2 className="text-2xl font-bold text-white mb-6">Send Us a Message</h2>

            {/* Success / Error confirmation message */}
            {confirmMessage && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mb-6 flex items-start gap-3 rounded-xl border px-4 py-3 ${
                  confirmMessage.type === 'success'
                    ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-100'
                    : 'border-red-400/50 bg-red-500/20 text-red-100'
                }`}
              >
                {confirmMessage.type === 'success' ? (
                  <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-400" />
                )}
                <p className="flex-1 text-sm font-medium">{confirmMessage.text}</p>
                <button
                  type="button"
                  onClick={clearConfirm}
                  className="flex-shrink-0 rounded p-1 hover:bg-white/10 transition-colors"
                  aria-label="Dismiss"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
            
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Name Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-200 mb-1 ml-1">Name</label>
                  <input 
                    type="text" 
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="John Doe"
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>
                
                {/* Email Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-200 mb-1 ml-1">Email / Phone</label>
                  <input 
                    type="text" 
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="john@example.com"
                    required
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>
              </div>

              {/* Subject Input */}
              <div>
                <label className="block text-sm font-medium text-gray-200 mb-1 ml-1">Subject</label>
                <input 
                  type="text" 
                  name="subject"
                  value={formData.subject}
                  onChange={handleChange}
                  placeholder="How can we help?"
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
                />
              </div>

              {/* Message Textarea */}
              <div>
                <label className="block text-sm font-medium text-gray-200 mb-1 ml-1">Message</label>
                <textarea 
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Write your message here..."
                  rows={4}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all resize-none"
                ></textarea>
              </div>

              {/* Submit Button */}
              <button 
                type="submit" 
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-4 rounded-xl shadow-lg hover:shadow-emerald-500/30 transition-all duration-300 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Sending...' : 'Send Message'}
                {!isSubmitting && <Send className="w-5 h-5" />}
              </button>
            </form>
          </motion.div>

        </div>
      </div>
    </div>
  );
}