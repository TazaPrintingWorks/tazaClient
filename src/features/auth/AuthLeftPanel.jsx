import { useEffect, useState } from "react";

const SLIDES = [
  "/assets/taza-bg-1.jpg",
  "/assets/taza-bg-2.jpg",
];

export default function AuthLeftPanel({ className = "login-left" }) {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className={className}>
      <div className="auth-bg-stage" aria-hidden="true">
        {SLIDES.map((src, index) => (
          <img
            key={src}
            src={src}
            alt=""
            className={`auth-bg-slide auth-bg-slide--${index % 2 === 0 ? "a" : "b"}${
              activeSlide === index ? " is-active" : ""
            }`}
          />
        ))}
      </div>
      <div className="left-overlay" />
      <div className="left-content">
        <div className="brand-logo">
          <img
            src="/assets/taza-logo-white.png"
            alt="Taza Printing Works"
            className="taza-auth-logo-white"
          />
          <h1 className="brand-name">Taza Printing Works</h1>
          <p className="brand-sub">
            Printing &amp; Material Supplier
            <br />
            Management System
          </p>
        </div>
        <div className="brand-divider">
          <span className="divider-line" />
          <span className="divider-dot" />
          <span className="divider-line" />
        </div>
        <p className="brand-tagline">Manage. Print. Grow.</p>
      </div>
    </div>
  );
}
