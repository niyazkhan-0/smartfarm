import Link from "next/link";
import Image from "next/image";
import homeData from "../data/homedata.json";
import TestimonialCard from "./components/TestimonialCard";

type HomeData = {
  hero: { title: string; tagline: string; description: string; image: string; imageAlt: string };
  testimonials: Array<{ id: string; name: string; role: string; content: string; avatarUrl?: string; rating?: number; delay?: number }>;
  cta: { label: string; href: string };
};

const data = homeData as HomeData;

export default function Home() {
  const { hero, testimonials, cta } = data;

  return (
    <div className="min-h-screen bg-white">
      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-7 lg:pt-10 pb-6 lg:pb-10">
        <div className="grid lg:grid-cols-2 gap-5 lg:gap-8 items-center">
          <div className="space-y-6">
            <h1
              className="home-initial-opacity-0 home-animate-fade-up home-delay-0 text-3xl sm:text-4xl lg:text-5xl font-bold text-gray-900 tracking-tight leading-tight"
              style={{ maxWidth: "20ch" }}
            >
              {hero.title}
            </h1>
            <p className="home-initial-opacity-0 home-animate-fade-up home-delay-100 text-2xl sm:text-3xl font-bold text-emerald-600">
              {hero.tagline}
            </p>
            <p className="home-initial-opacity-0 home-animate-fade-up home-delay-200 text-gray-600 text-base sm:text-lg leading-relaxed max-w-xl">
              {hero.description}
            </p>
          </div>
          <div className="home-initial-opacity-0 home-animate-scale-in home-delay-300 relative aspect-[4/3] lg:aspect-auto lg:min-h-[360px] rounded-2xl sm:rounded-3xl overflow-hidden bg-emerald-50 shadow-xl">
            <Image
              src={hero.image}
              alt={hero.imageAlt}
              fill
              className="object-cover"
              sizes="(max-width: 1024px) 100vw, 50vw"
              priority
            />
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {testimonials.map((t: HomeData["testimonials"][number]) => (
            <TestimonialCard
              key={t.id}
              name={t.name}
              role={t.role}
              content={t.content}
              avatarUrl={t.avatarUrl}
              rating={t.rating ?? 5}
              delay={t.delay ?? 0}
            />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 lg:pb-14">
        <div className="flex justify-center">
          <Link
            href={cta.href}
            className="home-initial-opacity-0 home-animate-fade-up home-delay-700 inline-flex items-center justify-center px-8 py-4 rounded-full text-lg font-bold text-white bg-emerald-600 shadow-lg hover:bg-emerald-500 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:ring-offset-2"
            style={{ animationDelay: "700ms" }}
          >
            {cta.label}
          </Link>
        </div>
      </section>
    </div>
  );
}
