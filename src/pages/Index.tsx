import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ServiceCard from "@/components/ServiceCard";
import ServiceModal from "@/components/ServiceModal";
import BookingModal from "@/components/BookingModal";
import Cart from "@/components/Cart";
import { services } from "@/data/services";
import { Service, CartItem } from "@/types/service";
import { Building2, Menu } from "lucide-react";
import heroBackground from "@/assets/hero-background.jpg";
import logo from "@/assets/logo.png";
import scanar360 from "@/assets/scanar-360.png";
import scanarProduct from "@/assets/scanar-product.png";
import showcaseBim from "@/assets/showcase-bim.jpg";
import showcaseDrone from "@/assets/showcase-drone.jpg";
import showcaseLidar from "@/assets/showcase-lidar.jpg";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";

const Index = () => {
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  
  const autoplayPlugin = useRef(
    Autoplay({ delay: 4000, stopOnInteraction: false })
  );

  const categories = ["All", "Laser Scanners", "Reality Capture", "BIM Services", "Software Training"];

  const filteredServices = selectedCategory === "All" 
    ? services 
    : services.filter(s => s.category === selectedCategory);

  const handleServiceClick = (service: Service) => {
    setSelectedService(service);
    setShowServiceModal(true);
  };

  const handleAddToCart = (service: Service) => {
    setShowServiceModal(false);
    setSelectedService(service);
    setShowBookingModal(true);
  };

  const handleBuyNow = (service: Service) => {
    setShowServiceModal(false);
    setSelectedService(service);
    setShowBookingModal(true);
  };

  const handleBookingComplete = (cartItem: CartItem) => {
    const existingItemIndex = cartItems.findIndex(
      item => item.service.id === cartItem.service.id
    );

    if (existingItemIndex >= 0) {
      const updatedItems = [...cartItems];
      updatedItems[existingItemIndex] = {
        ...updatedItems[existingItemIndex],
        quantity: updatedItems[existingItemIndex].quantity + 1,
      };
      setCartItems(updatedItems);
    } else {
      setCartItems([...cartItems, cartItem]);
    }
  };

  const handleRemoveFromCart = (serviceId: string) => {
    setCartItems(cartItems.filter(item => item.service.id !== serviceId));
  };

  const handleUpdateQuantity = (serviceId: string, quantity: number) => {
    setCartItems(
      cartItems.map(item =>
        item.service.id === serviceId ? { ...item, quantity } : item
      )
    );
  };

  const handleCheckout = () => {
    alert("Checkout functionality would be implemented here with payment processing and scheduling system.");
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-[180px]">
            <img src={logo} alt="C4 Consulting Logo" className="h-10 w-auto" />
            <span className="text-lg font-bold">CONSULTING</span>
          </div>
          
          <div className="flex-1 max-w-xl">
            <div className="relative">
              <input 
                type="text" 
                placeholder="Search services..." 
                className="w-full px-4 py-2 rounded-full bg-primary-foreground/10 text-primary-foreground placeholder:text-primary-foreground/60 border border-primary-foreground/20 focus:outline-none focus:border-accent"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="ghost" className="text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/10">
              Log In
            </Button>
            <Button variant="outline" className="border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary">
              Sign Up
            </Button>
            <Cart
              items={cartItems}
              onRemoveItem={handleRemoveFromCart}
              onUpdateQuantity={handleUpdateQuantity}
              onCheckout={handleCheckout}
            />
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section 
        className="relative overflow-hidden text-white"
        style={{
          backgroundImage: `linear-gradient(135deg, rgba(0, 188, 212, 0.85), rgba(0, 172, 193, 0.8)), url(${heroBackground})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="container mx-auto px-4 py-20 relative z-10">
          <div className="max-w-2xl">
            <h2 className="text-4xl font-bold mb-4">
              Complete environmental digitization
            </h2>
            <Button 
              size="lg" 
              className="bg-secondary text-secondary-foreground hover:bg-beige-dark font-semibold mt-6"
              onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Preorder Now
            </Button>
          </div>
        </div>
      </section>

      {/* Showcase Carousel */}
      <section className="bg-muted/30 py-8 border-b border-border">
        <div className="container mx-auto px-4">
          <Carousel
            opts={{
              align: "start",
              loop: true,
            }}
            plugins={[autoplayPlugin.current]}
            className="w-full"
          >
            <CarouselContent>
              <CarouselItem className="md:basis-1/2 lg:basis-1/3">
                <div className="p-2">
                  <div className="relative overflow-hidden rounded-lg bg-card border border-border aspect-video group">
                    <img
                      src={scanar360}
                      alt="scanAR 360 - Coming Soon"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <Badge variant="secondary" className="mb-2">Coming Soon</Badge>
                        <h3 className="text-lg font-bold text-foreground">scanAR 360</h3>
                        <p className="text-sm text-muted-foreground">Next-gen reality capture technology</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
              <CarouselItem className="md:basis-1/2 lg:basis-1/3">
                <div className="p-2">
                  <div className="relative overflow-hidden rounded-lg bg-card border border-border aspect-video group">
                    <img
                      src={scanarProduct}
                      alt="scanAR Product"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <Badge variant="secondary" className="mb-2">New Technology</Badge>
                        <h3 className="text-lg font-bold text-foreground">scanAR System</h3>
                        <p className="text-sm text-muted-foreground">Advanced scanning capabilities</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
              <CarouselItem className="md:basis-1/2 lg:basis-1/3">
                <div className="p-2">
                  <div className="relative overflow-hidden rounded-lg bg-card border border-border aspect-video group">
                    <img
                      src={showcaseDrone}
                      alt="Drone Reality Capture"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <h3 className="text-lg font-bold text-foreground">Drone Services</h3>
                        <p className="text-sm text-muted-foreground">Aerial reality capture</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
              <CarouselItem className="md:basis-1/2 lg:basis-1/3">
                <div className="p-2">
                  <div className="relative overflow-hidden rounded-lg bg-card border border-border aspect-video group">
                    <img
                      src={showcaseLidar}
                      alt="LiDAR Scanning"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <h3 className="text-lg font-bold text-foreground">LiDAR Scanning</h3>
                        <p className="text-sm text-muted-foreground">Precise point cloud capture</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
              <CarouselItem className="md:basis-1/2 lg:basis-1/3">
                <div className="p-2">
                  <div className="relative overflow-hidden rounded-lg bg-card border border-border aspect-video group">
                    <img
                      src={showcaseBim}
                      alt="BIM Services"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <h3 className="text-lg font-bold text-foreground">BIM Modeling</h3>
                        <p className="text-sm text-muted-foreground">Professional 3D modeling services</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
            </CarouselContent>
            <CarouselPrevious className="left-2" />
            <CarouselNext className="right-2" />
          </Carousel>
        </div>
      </section>

      {/* Services Section */}
      <section id="services" className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold text-foreground mb-4">Our Services</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Professional architectural consulting services with transparent pricing and instant booking
            </p>
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1 mb-8 border-b border-border">
            {categories.map((category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-3 text-sm font-medium transition-colors relative ${
                  selectedCategory === category 
                    ? "text-foreground" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {category.toUpperCase()}
                {selectedCategory === category && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground" />
                )}
              </button>
            ))}
          </div>

          {/* Services Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                onClick={() => handleServiceClick(service)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-24">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src={logo} alt="C4 Consulting Logo" className="h-8 w-auto" />
                <span className="text-lg font-bold">C4 Consulting</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Professional architectural consulting services including reality capture, BIM, and
                software training.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Services</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Reality Capture</li>
                <li>BIM Services</li>
                <li>Software Training</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Contact</h3>
              <p className="text-sm text-muted-foreground">
                Ready to start your project?
                <br />
                Browse our services and book instantly.
              </p>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; {new Date().getFullYear()} C4 Consulting. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ServiceModal
        service={selectedService}
        open={showServiceModal}
        onClose={() => setShowServiceModal(false)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <BookingModal
        service={selectedService}
        open={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        onComplete={handleBookingComplete}
      />
    </div>
  );
};

export default Index;
