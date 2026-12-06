import HeroScrollAnimation from '../components/HeroScrollAnimation';
import ProductKnowledgeSection from '../components/ProductKnowledgeSection';
import ShopLocationsSection from '../components/ShopLocationsSection';
import { useLandingSmoothScroll } from '../hooks/useLandingSmoothScroll';

export default function HomePage() {
  useLandingSmoothScroll();

  return (
    <div className="landing-dark-flow">
      <HeroScrollAnimation />
      <ShopLocationsSection />
      <ProductKnowledgeSection />
    </div>
  );
}
