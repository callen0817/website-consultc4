import { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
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
import logo from "@/assets/logo-black.png";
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
  type CarouselApi,
} from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";

const Index = () => {
  const location = useLocation();
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [activeSlide, setActiveSlide] = useState(0);
  const autoplayPlugin = useRef(
    Autoplay({ delay: 4000, stopOnInteraction: false })
  );

  // Open scanAR modal if navigated with state
  useEffect(() => {
    if (location.state?.openScanar) {
      const scanarService = services.find(s => s.id === "scanar");
      if (scanarService) {
        setSelectedService(scanarService);
        setShowServiceModal(true);
      }
      // Clear the state so it doesn't re-trigger on navigation
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  // Sync activeSlide with carousel
  useEffect(() => {
    if (!carouselApi) return;
    const onSelect = () => setActiveSlide(carouselApi.selectedScrollSnap());
    carouselApi.on("select", onSelect);
    onSelect();
    return () => { carouselApi.off("select", onSelect); };
  }, [carouselApi]);

  const handleServiceNameClick = (index: number) => {
    carouselApi?.scrollTo(index);
  };

  const handleServiceClick = (service: Service) => {
    setSelectedService(service);
    setShowServiceModal(true);
  };

  const handleAddToCart = (service: Service) => {
    const isProduct = ['scanar', 'scanhub'].includes(service.id);
    
    if (isProduct) {
      // For products, add directly to cart without configuration
      const cartItem: CartItem = {
        service,
        quantity: 1,
        selectedDeliverables: []
      };
      handleBookingComplete(cartItem);
    } else {
      setShowServiceModal(false);
      setSelectedService(service);
      setShowBookingModal(true);
    }
  };

  const handleBuyNow = (service: Service) => {
    const isProduct = ['scanar', 'scanhub'].includes(service.id);
    
    if (isProduct) {
      // For products, add directly to cart without configuration
      const cartItem: CartItem = {
        service,
        quantity: 1,
        selectedDeliverables: []
      };
      handleBookingComplete(cartItem);
    } else {
      setShowServiceModal(false);
      setSelectedService(service);
      setShowBookingModal(true);
    }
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
    if (cartItems.length === 0) return;
    
    const subject = encodeURIComponent("C4 Consulting - Service Request");
    const body = encodeURIComponent(
      `Service Request Details:\n\n` +
      cartItems.map(item => {
        let details = `Service: ${item.service.name}\n`;
        details += `Category: ${item.service.category}\n`;
        details += `Quantity: ${item.quantity}\n`;
        details += `Base Price: $${item.service.startingPrice.toLocaleString()}\n`;
        if (item.selectedDeliverables.length > 0) {
          details += `Selected Deliverables:\n${item.selectedDeliverables.map(d => `  - ${d}`).join('\n')}\n`;
        }
        if (item.notes) {
          details += `Notes: ${item.notes}\n`;
        }
        if (item.customRequirements) {
          details += `Custom Requirements: ${item.customRequirements}\n`;
        }
        return details;
      }).join('\n---\n\n') +
      `\n\nTotal Estimated: $${cartItems.reduce((sum, item) => sum + (item.service.startingPrice * item.quantity), 0).toLocaleString()}`
    );
    
    window.location.href = `mailto:chris@consultc4.com?subject=${subject}&body=${body}`;
  };

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>LiDAR Scanning, Matterport & BIM Services | C4 Consulting Shop</title>
        <meta name="description" content="Book LiDAR scanning, Matterport, drone reality capture, photogrammetry, BIM (3D modeling), and the AV scanAR. NMSDC-certified, serving government, data centers, industrial, and high-end residential across the DMV, NYC, LA, Dallas–Fort Worth, Miami &amp; South Florida, Fort Myers, Cape Coral, Orlando, Portland, Las Vegas, and the Caribbean." />
        <link rel="canonical" href="https://scanar.lovable.app/shop" />
        <meta property="og:title" content="LiDAR Scanning, Matterport & BIM Services | C4 Consulting Shop" />
        <meta property="og:description" content="Book reality capture and BIM services from an NMSDC-certified firm — LiDAR, Matterport, drone, and the AV scanAR for government, data center, industrial, and high-end residential projects." />
        <meta property="og:url" content="https://scanar.lovable.app/shop" />
      </Helmet>
      <h1 className="sr-only">LiDAR Scanning, Matterport, Reality Capture & BIM Services Shop</h1>
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background text-foreground border-b border-border">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-[180px]">
            <img src={logo} alt="C4 Consulting Logo" className="h-10 w-auto" />
            <span className="text-lg font-bold">C4 CONSULTING</span>
          </div>
          
          <div className="flex-1 max-w-xl">
            <div className="relative">
              <label htmlFor="shop-search" className="sr-only">Search services</label>
              <input 
                id="shop-search"
                type="text" 
                placeholder="Search services..." 
                aria-label="Search services"
                className="w-full px-4 py-2 rounded-full bg-muted text-foreground placeholder:text-muted-foreground border border-border focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Cart
              items={cartItems}
              onRemoveItem={handleRemoveFromCart}
              onUpdateQuantity={handleUpdateQuantity}
              onCheckout={handleCheckout}
            />
          </div>
        </div>
      </header>

      {/* Showcase Carousel */}
      <section className="bg-muted/30 border-b border-border" aria-labelledby="showcase-heading">
        <h2 id="showcase-heading" className="sr-only">Featured services</h2>
        <Carousel
            opts={{
              align: "center",
              loop: true,
            }}
            plugins={[autoplayPlugin.current]}
            className="w-full"
          >
            <CarouselContent className="-ml-0">
              <CarouselItem className="basis-full pl-0">
                <div className="">
                    <div className="relative overflow-hidden bg-card border-r border-border h-[250px] group cursor-pointer" onClick={() => {
                    const service = services.find(s => s.id === "scanar");
                    if (service) handleServiceClick(service);
                  }}>
                    <img
                      src={scanarProduct}
                      alt="scanAR Product"
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <Badge variant="secondary" className="mb-2">New Technology</Badge>
                        <h3 className="text-lg font-bold text-foreground">AV scanAR</h3>
                        <p className="text-sm text-muted-foreground">Advanced scanning capabilities</p>
                      </div>
                    </div>
                  </div>
                </div>
              </CarouselItem>
              <CarouselItem className="basis-full pl-0">
                <div className="">
                    <div className="relative overflow-hidden bg-card border-r border-border h-[250px] group cursor-pointer" onClick={() => {
                    const service = services.find(s => s.id === "drone-services");
                    if (service) handleServiceClick(service);
                  }}>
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
              <CarouselItem className="basis-full pl-0">
                <div className="">
                    <div className="relative overflow-hidden bg-card border-r border-border h-[250px] group cursor-pointer" onClick={() => {
                    const service = services.find(s => s.id === "lidar-scanning");
                    if (service) handleServiceClick(service);
                  }}>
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
              <CarouselItem className="basis-full pl-0">
                <div className="">
                  <div className="relative overflow-hidden bg-card border-r border-border h-[250px] group cursor-pointer" onClick={() => {
                    const service = services.find(s => s.id === "3d-modeling");
                    if (service) handleServiceClick(service);
                  }}>
                    <img
                      src={showcaseBim}
                      alt="BIM Services"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/20 to-transparent flex items-end p-4">
                      <div>
                        <h3 className="text-lg font-bold text-foreground">BIM (3D Modeling)</h3>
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
      </section>

      {/* Services Section */}
      <section id="services" className="py-4" aria-labelledby="services-heading">
        <div className="container mx-auto px-4">
          <h2 id="services-heading" className="sr-only">Services</h2>
          {/* Service Name List */}
          <div className="flex flex-wrap justify-center gap-1 mb-8 border-b border-border">
            {services.map((service, index) => (
              <button
                key={service.id}
                onClick={() => handleServiceNameClick(index)}
                className={`px-4 py-3 text-sm font-medium transition-colors relative ${
                  activeSlide === index
                    ? "text-foreground" 
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {service.name.toUpperCase()}
                {activeSlide === index && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground" />
                )}
              </button>
            ))}
          </div>

          {/* Services Carousel */}
          <div className="max-w-lg mx-auto">
            <Carousel
              opts={{ align: "center", loop: true }}
              setApi={setCarouselApi}
              className="w-full"
            >
              <CarouselContent>
                {services.map((service) => (
                  <CarouselItem key={service.id} className="basis-full">
                    <ServiceCard
                      service={service}
                      onClick={() => handleServiceClick(service)}
                    />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="-left-12" />
              <CarouselNext className="-right-12" />
            </Carousel>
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
                C4 Consulting is a Construction-based AECO Consultancy and Reality Capture Collective that leverages cutting edge technology and best practices to generate deliverables.
                <br /><br />
                Expanding from construction to hardware, software, and other design initiatives, C4 manages to ever-improve efficiency through vertical and horizontal integrating endeavors that can be leveraged by all industries.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Services</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Hardware</li>
                <li>Software</li>
                <li>Reality Capture</li>
                <li>BIM Services</li>
                <li>Training</li>
                <li>Custom Services</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-4">Contact</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Email: <a href="mailto:chris@consultc4.com" className="hover:text-foreground">chris@consultc4.com</a></p>
                <p>Phone: <a href="tel:+13012545556" className="hover:text-foreground">+1 301 254 5556</a></p>
                <p className="text-xs pt-2">
                  DMV (DC, Maryland, Virginia) | NYC | Los Angeles | Las Vegas | Portland | Chicago | Dallas–Fort Worth | Houston | New Orleans | Miami &amp; South Florida | Fort Myers | Cape Coral | Orlando | Caribbean
                </p>
                <p className="text-xs pt-2 text-muted-foreground/80">
                  NMSDC-certified minority business serving government, data center, industrial, and high-end residential clients.
                </p>
                <div className="flex gap-3 mt-4">
                  <a href="https://www.instagram.com/consultc4/" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors" aria-label="Instagram">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
                  </a>
                  <a href="https://www.linkedin.com/company/42111708" target="_blank" rel="noopener noreferrer" className="hover:text-foreground transition-colors" aria-label="LinkedIn">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>
                  </a>
                </div>
              </div>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-8 text-center text-sm text-muted-foreground">
            <p>&copy; 2026 Creative Coordinated Construction Consulting, LLC. All rights reserved.</p>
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
