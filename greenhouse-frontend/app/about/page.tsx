'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';
import { 
  CheckCircle2, 
  Leaf, 
  Activity, 
  Cloud, 
  Cpu,
  Droplets
} from 'lucide-react';

export default function About() {
  // Animation variants for Framer Motion
  const fadeInUp = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } }
  };

  const staggerContainer = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const features = [
    { text: "Real-time monitoring", icon: <Activity className="w-5 h-5 text-emerald-500" /> },
    { text: "Automatic climate control", icon: <Leaf className="w-5 h-5 text-emerald-500" /> },
    { text: "Cloud-based dashboard", icon: <Cloud className="w-5 h-5 text-emerald-500" /> },
    { text: "Data-driven farming", icon: <Droplets className="w-5 h-5 text-emerald-500" /> },
  ];

  return (
    <div className="min-h-screen bg-[#fafafa] font-sans selection:bg-emerald-100 selection:text-emerald-900 pb-20">
      
      {/* Hero Section */}
      <motion.section 
        className="pt-24 pb-16 px-4 max-w-4xl mx-auto text-center"
        initial="hidden"
        animate="visible"
        variants={staggerContainer}
      >
        <motion.h1 
          variants={fadeInUp}
          className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-6"
        >
          About Smart GreenHouse System
        </motion.h1>
        <motion.p 
          variants={fadeInUp}
          className="text-lg md:text-xl text-gray-500 max-w-2xl mx-auto leading-relaxed"
        >
          This project is designed to help farmers maintain optimal greenhouse conditions using intelligent, IoT-based automation.
        </motion.p>
      </motion.section>

      {/* Overview Section */}
      <section className="px-4 max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          
          {/* Left Side: Image with float animation */}
          <motion.div 
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 0.7 }}
            className="relative"
          >
            {/* Decorative background blob */}
            <div className="absolute -inset-4 bg-emerald-100/50 rounded-[2rem] blur-xl -z-10"></div>
            
            <div className="relative h-[400px] w-full rounded-[2rem] overflow-hidden shadow-2xl ring-1 ring-gray-900/5">
              {/* Replace src with your actual greenhouse image path */}
              <Image 
                src="https://imgs.search.brave.com/6wcvWvj8OGM9uQ9kZGa33kVyPgHMMoqeJdsv3QPLD9I/rs:fit:860:0:0:0/g:ce/aHR0cHM6Ly93YWxs/cGFwZXJhY2Nlc3Mu/Y29tL2Z1bGwvMTY2/MzU5My5qcGc" 
                alt="Lush green plants inside a modern greenhouse"
                fill
                className="object-cover transition-transform duration-700 hover:scale-105"
              />
            </div>
          </motion.div>

          {/* Right Side: Features */}
          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={staggerContainer}
            className="flex flex-col justify-center"
          >
            <motion.h2 variants={fadeInUp} className="text-3xl font-bold text-gray-900 mb-6">
              Overview
            </motion.h2>
            <motion.p variants={fadeInUp} className="text-gray-600 mb-8 leading-relaxed">
              SmartFarm leverages low-latency sensor networks to continuously track temperature, humidity, and soil moisture. By automating fans, windows, and irrigation pumps, it ensures your crops thrive while conserving water and energy.
            </motion.p>

            <div className="grid sm:grid-cols-2 gap-4">
              {features.map((feature, idx) => (
                <motion.div 
                  key={idx}
                  variants={fadeInUp}
                  className="flex items-center gap-3 p-4 rounded-xl bg-white shadow-sm border border-gray-100 hover:shadow-md hover:border-emerald-100 transition-all cursor-default group"
                >
                  <div className="flex-shrink-0 p-2 bg-emerald-50 rounded-lg group-hover:scale-110 transition-transform duration-300">
                    {feature.icon}
                  </div>
                  <span className="font-medium text-gray-700">{feature.text}</span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Bonus Section: How it Works (Highlights your ESP32 architecture) */}
      <motion.section 
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-50px" }}
        variants={staggerContainer}
        className="mt-32 px-4 max-w-5xl mx-auto"
      >
        <div className="text-center mb-16">
          <motion.h2 variants={fadeInUp} className="text-3xl font-bold text-gray-900 mb-4">How It Works</motion.h2>
          <motion.p variants={fadeInUp} className="text-gray-500">The architecture powering your automated farm.</motion.p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              title: "Data Collection",
              desc: "ESP32 microcontrollers gather precise readings from analog soil moisture and DHT temperature sensors.",
              icon: <Cpu className="w-8 h-8 text-emerald-600" />
            },
            {
              title: "Cloud Processing",
              desc: "Data is synced securely to the cloud via APIs, logging 24-hour histories and weekly summaries.",
              icon: <Cloud className="w-8 h-8 text-blue-500" />
            },
            {
              title: "Automated Action",
              desc: "The system triggers relays for fans and irrigation automatically when ideal thresholds are crossed.",
              icon: <Activity className="w-8 h-8 text-amber-500" />
            }
          ].map((item, idx) => (
            <motion.div 
              key={idx}
              variants={fadeInUp}
              className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:-translate-y-1 hover:shadow-lg transition-all duration-300"
            >
              <div className="w-14 h-14 bg-gray-50 rounded-xl flex items-center justify-center mb-6">
                {item.icon}
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">{item.title}</h3>
              <p className="text-gray-500 leading-relaxed">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </motion.section>

    </div>
  );
}