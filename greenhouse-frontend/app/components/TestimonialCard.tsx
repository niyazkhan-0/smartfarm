'use client';

import { motion } from 'framer-motion';
import { Star, Quote } from 'lucide-react';

export interface TestimonialProps {
  name: string;
  role: string;
  content: string;
  avatarUrl?: string;
  rating?: number; // Defaults to 5 if not provided
  delay?: number;  // For staggered entrance animations
}

export default function TestimonialCard({ 
  name, 
  role, 
  content, 
  avatarUrl, 
  rating = 5,
  delay = 0 
}: TestimonialProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.5, delay: delay, ease: "easeOut" }}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      className="relative bg-white p-8 rounded-2xl shadow-sm border border-gray-100 overflow-hidden group"
    >
      {/* Decorative Background Quote Icon */}
      <div className="absolute -top-4 -right-4 z-0 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-12">
        <Quote fill="currentColor" className="w-24 h-24 text-emerald-50/60" />
      </div>

      <div className="relative z-10 flex flex-col h-full">
        {/* Star Rating */}
        <div className="flex gap-1 mb-4">
          {[...Array(5)].map((_, i) => (
            <Star 
              key={i} 
              className={`w-4 h-4 ${i < rating ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} 
            />
          ))}
        </div>

        {/* Testimonial Content */}
        <p className="text-gray-600 leading-relaxed mb-6 flex-grow italic">
          "{content}"
        </p>

        {/* User Profile */}
        <div className="flex items-center gap-4 mt-auto pt-6 border-t border-gray-50">
          {avatarUrl ? (
            <img 
              src={avatarUrl} 
              alt={name} 
              className="w-12 h-12 rounded-full object-cover ring-2 ring-emerald-50"
            />
          ) : (
            // Fallback avatar if no URL is provided
            <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-lg ring-2 ring-emerald-50">
              {name.charAt(0)}
            </div>
          )}
          
          <div>
            <h4 className="font-bold text-gray-900 leading-tight">{name}</h4>
            <p className="text-sm text-gray-500">{role}</p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}