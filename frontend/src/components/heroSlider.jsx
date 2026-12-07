import { useState, useEffect, useRef } from 'react';
import './heroSlider.css';

const slidesData = [
  {
    id: 1,
    image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1400&q=80",
    tag: "خصومات تصل إلى 70%",
    title: "أكل مطاعم طازة.. بسعر ذكي وبدون هدر",
    description: "اكتشف وجبات ومخبوزات طازة من أفضل المطاعم القريبة منك في نهاية اليوم بأسعار مخفضة.",
    btnText: "استكشف الوجبات",
    btnLink: "#explore"
  },
  {
    id: 2,
    image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1400&q=80",
    tag: "الاستدامة والبيئة",
    title: "كل وجبة تنقذها.. خطوة أخضر لكوكبنا",
    description: "ساهم في تقليل هدر الطعام وحماية البيئة مع كل طلب أو تبرع بتعمله عبر منصتنا.",
    btnText: "اعرف رسالتنا",
    btnLink: "#about"
  },
  {
    id: 3,
    image: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1400&q=80",
    tag: "للمطاعم والمخابز",
    title: "عندك فائض في مطعمك؟ حوّله لفرصة",
    description: "انضم كشريك في RescueBite، قلل خسائرك اليومية، ووصّل أكلك للي يستحقه.",
    btnText: "انضم كشريك",
    btnLink: "#register"
  }
];

const HeroSlider = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const sliderRef = useRef(null);

  // دالة للانتقال لشريحة معينة
  const goToSlide = (index) => {
    setCurrentSlide(index);
    if (sliderRef.current) {
      const slideWidth = sliderRef.current.clientWidth;
      sliderRef.current.scrollTo({
        left: index * slideWidth,
        behavior: 'smooth'
      });
    }
  };

  // تقليب تلقائي كل 5 ثواني
  useEffect(() => {
    const interval = setInterval(() => {
      const nextIndex = (currentSlide + 1) % slidesData.length;
      goToSlide(nextIndex);
    }, 5000);

    return () => clearInterval(interval);
  }, [currentSlide]);

  return (
    <section className="hero-container">
      <div className="slider-wrapper">
        
        {/* السلايدر الأساسي */}
        <div className="slider" ref={sliderRef}>
          {slidesData.map((slide) => (
            <div key={slide.id} className="slide-item">
              <img src={slide.image} alt={slide.title} />
              <div className="slide-overlay"></div>
              
              {/* المحتوى اللي فوق الصورة */}
              <div className="slide-content">
                <span className="slide-tag">{slide.tag}</span>
                <h2>{slide.title}</h2>
                <p>{slide.description}</p>
                <a href={slide.btnLink} className="slide-cta">
                  {slide.btnText}
                </a>
              </div>
            </div>
          ))}
        </div>

        {/* زراير التنقل (Dots) */}
        <div className="slider-nav">
          {slidesData.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Slide ${index + 1}`}
              className={`nav-dot ${currentSlide === index ? 'active' : ''}`}
              onClick={() => goToSlide(index)}
            />
          ))}
        </div>

      </div>
    </section>
  );
};

export default HeroSlider;