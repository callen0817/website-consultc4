import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { 
  ArrowRight, 
  Check, 
  Play, 
  Glasses, 
  Scan, 
  Satellite, 
  Camera,
  Building2,
  Trees,
  Home,
  Factory,
  ChevronDown,
  Star,
  Zap,
  Shield,
  Clock,
  Palette,
  Bot,
  Boxes,
  GraduationCap
} from "lucide-react";
import scanarProduct from "@/assets/scanar-product-transparent.png";
import logoBlack from "@/assets/logo-black.png";
import ParticleField from "@/components/ParticleField";
import React from "react";

const ScanarLegacy = () => {
  const [showVideo, setShowVideo] = React.useState(false);

  const scrollToFeatures = () => {
    document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-gradient-hero text-primary-foreground overflow-x-hidden">
      <Helmet>
        <title>AV scanAR — LiDAR, Matterport & Reality Capture Hardware</title>
        <meta name="description" content="The AV scanAR combines LiDAR, photogrammetry, Matterport-grade capture, and dual RTK in one wearable rig. Built for data centers, industrial, government, and high-end residential reality capture across the DMV, NYC, LA, Dallas–Fort Worth, Miami, Orlando, and the Caribbean." />
        <link rel="canonical" href="https://scanar.lovable.app/" />
        <meta property="og:title" content="AV scanAR — LiDAR, Matterport & Reality Capture Hardware" />
        <meta property="og:description" content="LiDAR, photogrammetry, Matterport-grade capture, and dual RTK in one wearable rig. NMSDC-certified, serving government, data center, industrial, and high-end residential clients." />
        <meta property="og:url" content="https://scanar.lovable.app/" />
        <script type="application/ld+json">{`{
          "@context": "https://schema.org",
          "@type": "Product",
          "name": "AV scanAR",
          "brand": { "@type": "Brand", "name": "C4 Consulting" },
          "description": "Wearable reality capture rig combining LiDAR, photogrammetry, and dual RTK antennas for construction-grade scanning. An alternative to traditional Matterport workflows for data center, industrial, government, and high-end residential projects.",
          "category": "Reality Capture Hardware",
          "offers": {
            "@type": "Offer",
            "price": "25000",
            "priceCurrency": "USD",
            "availability": "https://schema.org/PreOrder",
            "url": "https://scanar.lovable.app/shop"
          }
        }`}</script>
      </Helmet>
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-primary/80 backdrop-blur-xl border-b border-cyan/10">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-primary-foreground rounded-lg p-1">
              <img src={logoBlack} alt="C4 Consulting" className="h-8 w-auto" />
            </div>
            <span className="text-xl font-bold tracking-tight">C4 Consulting</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-primary-foreground/70 hover:text-cyan transition-colors text-sm font-medium">Features</a>
            <a href="#specs" className="text-primary-foreground/70 hover:text-cyan transition-colors text-sm font-medium">Specs</a>
            <a href="#usecases" className="text-primary-foreground/70 hover:text-cyan transition-colors text-sm font-medium">Use Cases</a>
            <Link to="/shop" className="text-primary-foreground/70 hover:text-cyan transition-colors text-sm font-medium">Shop All</Link>
          </div>
          <Link to="/shop" state={{ openScanar: true }}>
            <Button className="bg-cyan hover:bg-cyan-glow text-primary font-semibold px-6 transition-all hover:shadow-glow-sm">
              Pre-Order Now
            </Button>
          </Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center pt-20">
        {/* Interactive Particle Field */}
        <ParticleField />
        
        {/* Background Glow Effects */}
        <div className="absolute inset-0 bg-gradient-radial-glow opacity-50 pointer-events-none" style={{ zIndex: 0 }} />
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-cyan/5 rounded-full blur-[120px] pointer-events-none" style={{ zIndex: 0 }} />
        
        <div className="container mx-auto px-6 relative z-10">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 bg-cyan/10 border border-cyan/20 rounded-full px-4 py-2 text-sm">
                <Zap className="w-4 h-4 text-cyan" />
                <span className="text-cyan font-medium">World's First Wearable AR SLAM Scanner</span>
              </div>
              
              {/* Headline */}
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-extrabold leading-[1.1] tracking-tight">
                Map Any Space.
                <br />
                <span className="bg-gradient-to-r from-cyan to-cyan-glow bg-clip-text text-transparent">
                  Hands Free.
                </span>
              </h1>
              
              {/* Subheadline */}
              <p className="text-xl text-primary-foreground/70 max-w-lg leading-relaxed">
                Revolutionary AR-powered SLAM mapping with hemispherical LiDAR, RTK positioning, and global shutter cameras. Professional-grade 3D capture has never been this effortless.
              </p>
              
              {/* CTA Buttons */}
              <div className="flex flex-wrap gap-4 pt-4">
                <Link to="/shop" state={{ openScanar: true }}>
                  <Button size="lg" className="bg-cyan hover:bg-cyan-glow text-primary font-bold px-8 py-6 text-lg transition-all hover:shadow-glow group">
                    Pre-Order scanAR
                    <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </Button>
                </Link>
              <Button 
                size="lg" 
                variant="outline" 
                className="border-cyan/50 text-cyan bg-cyan/10 hover:bg-cyan/20 px-8 py-6 text-lg font-semibold"
                onClick={() => setShowVideo(true)}
              >
                <Play className="mr-2 w-5 h-5" />
                Watch Demo
              </Button>
              </div>
              
              {/* Trust Badges */}
              <div className="flex items-center gap-8 pt-6 text-sm text-primary-foreground/50">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan" />
                  <span>2-Year Warranty</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-cyan" />
                  <span>Ships 2026</span>
                </div>
              </div>
            </div>
            
            {/* Hero Image */}
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-radial-glow scale-150" />
              <div className="relative">
                <img 
                  src={scanarProduct} 
                  alt="scanAR Wearable SLAM Scanner" 
                  className="w-full max-w-lg mx-auto drop-shadow-2xl animate-[float_6s_ease-in-out_infinite]"
                />
                {/* Floating Feature Tags */}
                <div className="absolute top-1/4 -left-4 bg-primary/90 backdrop-blur border border-cyan/20 rounded-lg px-4 py-2 shadow-glow-sm animate-[float_4s_ease-in-out_infinite]">
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-2 h-2 rounded-full bg-cyan animate-pulse" />
                    <span>Hemispherical LiDAR</span>
                  </div>
                </div>
                <div className="absolute bottom-1/3 -right-4 bg-primary/90 backdrop-blur border border-cyan/20 rounded-lg px-4 py-2 shadow-glow-sm animate-[float_5s_ease-in-out_infinite_0.5s]">
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-2 h-2 rounded-full bg-cyan animate-pulse" />
                    <span>Dual RTK Antenna</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Scroll Indicator */}
        <button 
          onClick={scrollToFeatures}
          aria-label="Scroll to features"
          className="absolute bottom-8 left-1/2 -translate-x-1/2 text-primary-foreground/50 hover:text-cyan transition-colors animate-bounce"
        >
          <ChevronDown className="w-8 h-8" />
        </button>
      </section>

      {/* Problem/Solution Section */}
      <section className="py-24 relative">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-2 gap-16 items-center">
            <div className="space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold">
                Traditional Scanning is <span className="text-destructive">Broken</span>
              </h2>
              <ul className="space-y-4 text-primary-foreground/70">
                <li className="flex items-start gap-3">
                  <span className="text-destructive mt-1">✕</span>
                  <span>Heavy tripod setups that slow you down</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-destructive mt-1">✕</span>
                  <span>Hours of post-processing alignment work</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-destructive mt-1">✕</span>
                  <span>Motion blur ruining your captures</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-destructive mt-1">✕</span>
                  <span>GPS drift killing accuracy indoors</span>
                </li>
              </ul>
            </div>
            <div className="space-y-6">
              <h2 className="text-3xl md:text-4xl font-bold">
                scanAR <span className="text-cyan">Changes Everything</span>
              </h2>
              <ul className="space-y-4 text-primary-foreground/70">
                <li className="flex items-start gap-3">
                  <Check className="text-cyan mt-1 shrink-0" />
                  <span>Wearable design – just walk through any space</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="text-cyan mt-1 shrink-0" />
                  <span>Real-time SLAM processing, no alignment needed</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="text-cyan mt-1 shrink-0" />
                  <span>Global shutter cameras eliminate motion blur</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="text-cyan mt-1 shrink-0" />
                  <span>Dual RTK antenna for cm-level accuracy anywhere</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 relative">
        <div className="absolute inset-0 bg-gradient-radial-glow opacity-30" />
        <div className="container mx-auto px-6 relative z-10">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Technology That <span className="text-cyan">Doesn't Exist</span> Anywhere Else
            </h2>
            <p className="text-xl text-primary-foreground/70">
              We engineered scanAR from the ground up with proprietary innovations you won't find in any other scanner.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Feature 1 */}
            <div className="group bg-primary/50 backdrop-blur border border-cyan/10 rounded-2xl p-8 hover:border-cyan/30 transition-all hover:shadow-glow-sm">
              <div className="w-14 h-14 bg-cyan/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-cyan/20 transition-colors">
                <Scan className="w-7 h-7 text-cyan" />
              </div>
              <h3 className="text-xl font-bold mb-3">Hemispherical LiDAR</h3>
              <p className="text-primary-foreground/70 text-sm leading-relaxed">
                Industry-first 180° field of view captures everything around you in a single pass. No blind spots, no missed details.
              </p>
            </div>
            
            {/* Feature 2 */}
            <div className="group bg-primary/50 backdrop-blur border border-cyan/10 rounded-2xl p-8 hover:border-cyan/30 transition-all hover:shadow-glow-sm">
              <div className="w-14 h-14 bg-cyan/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-cyan/20 transition-colors">
                <Satellite className="w-7 h-7 text-cyan" />
              </div>
              <h3 className="text-xl font-bold mb-3">Dual RTK Antenna</h3>
              <p className="text-primary-foreground/70 text-sm leading-relaxed">
                Seamless indoor/outdoor positioning with centimeter-level accuracy. No GPS drift, no signal loss.
              </p>
            </div>
            
            {/* Feature 3 */}
            <div className="group bg-primary/50 backdrop-blur border border-cyan/10 rounded-2xl p-8 hover:border-cyan/30 transition-all hover:shadow-glow-sm">
              <div className="w-14 h-14 bg-cyan/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-cyan/20 transition-colors">
                <Camera className="w-7 h-7 text-cyan" />
              </div>
              <h3 className="text-xl font-bold mb-3">Global Shutter Cameras</h3>
              <p className="text-primary-foreground/70 text-sm leading-relaxed">
                Zero motion blur even at walking speed. Crystal-clear colorization for photorealistic 3D models.
              </p>
            </div>
            
            {/* Feature 4 */}
            <div className="group bg-primary/50 backdrop-blur border border-cyan/10 rounded-2xl p-8 hover:border-cyan/30 transition-all hover:shadow-glow-sm">
              <div className="w-14 h-14 bg-cyan/10 rounded-xl flex items-center justify-center mb-6 group-hover:bg-cyan/20 transition-colors">
                <Glasses className="w-7 h-7 text-cyan" />
              </div>
              <h3 className="text-xl font-bold mb-3">AR Glasses Interface</h3>
              <p className="text-primary-foreground/70 text-sm leading-relaxed">
                Real-time scan visualization, guidance, and controls right in your field of view. Truly hands-free operation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Use Cases Section */}
      <section id="usecases" className="py-24">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              One Device. <span className="text-cyan">Endless Applications.</span>
            </h2>
            <p className="text-xl text-primary-foreground/70">
              From architects to landscapers, scanAR transforms how professionals capture the physical world.
            </p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Building2 className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Interior Mapping</h3>
                <p className="text-primary-foreground/60 text-sm">Walk through any building and capture complete floor plans in minutes.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Home className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Exterior Facades</h3>
                <p className="text-primary-foreground/60 text-sm">Capture building exteriors with precise measurements and textures.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Trees className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Landscape Survey</h3>
                <p className="text-primary-foreground/60 text-sm">Map terrain, vegetation, and outdoor spaces with RTK precision.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Factory className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Industrial Sites</h3>
                <p className="text-primary-foreground/60 text-sm">Document factories, warehouses, and infrastructure as-built conditions.</p>
              </div>
            </div>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Palette className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Projection Mapping</h3>
                <p className="text-primary-foreground/60 text-sm">Create precise surface models for art installations and projection mapping.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Bot className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Robotic Autonomy</h3>
                <p className="text-primary-foreground/60 text-sm">Generate real-time spatial data for autonomous robot navigation and path planning.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <Boxes className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Digital Twins</h3>
                <p className="text-primary-foreground/60 text-sm">Create accurate digital replicas for simulations, analysis, and virtual operations.</p>
              </div>
            </div>
            
            <div className="group relative overflow-hidden rounded-2xl bg-gradient-to-b from-cyan/20 to-transparent p-1">
              <div className="bg-primary rounded-xl p-8 h-full">
                <GraduationCap className="w-10 h-10 text-cyan mb-4" />
                <h3 className="text-lg font-bold mb-2">Robot Training</h3>
                <p className="text-primary-foreground/60 text-sm">Enable human-guided training for autonomous robots with real-time spatial awareness.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Specs Section */}
      <section id="specs" className="py-24 bg-primary/50">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Technical <span className="text-cyan">Specifications</span>
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">180°</div>
              <div className="text-primary-foreground/70">LiDAR Field of View</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">±2cm</div>
              <div className="text-primary-foreground/70">RTK Positioning Accuracy</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">0.0</div>
              <div className="text-primary-foreground/70">Motion Blur (Global Shutter)</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">4K</div>
              <div className="text-primary-foreground/70">Camera Resolution</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">6hr</div>
              <div className="text-primary-foreground/70">Battery Life</div>
            </div>
            <div className="text-center">
              <div className="text-5xl font-bold text-cyan mb-2">1.2kg</div>
              <div className="text-primary-foreground/70">Total Weight</div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Trusted by <span className="text-cyan">Industry Leaders</span>
            </h2>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-primary/50 border border-cyan/10 rounded-2xl p-8">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-cyan text-cyan" />
                ))}
              </div>
              <p className="text-primary-foreground/80 mb-6 italic">
                "The hemispherical LiDAR is a game-changer. We mapped a 50,000 sq ft warehouse in under an hour with complete coverage."
              </p>
              <div className="font-semibold">Marcus Chen</div>
              <div className="text-primary-foreground/50 text-sm">Lead Surveyor, BuildTech Inc.</div>
            </div>
            
            <div className="bg-primary/50 border border-cyan/10 rounded-2xl p-8">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-cyan text-cyan" />
                ))}
              </div>
              <p className="text-primary-foreground/80 mb-6 italic">
                "Finally, a scanner that keeps up with me. No tripods, no motion blur, just walk and scan. It's revolutionized our workflow."
              </p>
              <div className="font-semibold">Sarah Mitchell</div>
              <div className="text-primary-foreground/50 text-sm">Principal Architect, Studio M</div>
            </div>
            
            <div className="bg-primary/50 border border-cyan/10 rounded-2xl p-8">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-cyan text-cyan" />
                ))}
              </div>
              <p className="text-primary-foreground/80 mb-6 italic">
                "The indoor/outdoor RTK transition is seamless. We captured an entire campus—buildings and landscaping—in one continuous session."
              </p>
              <div className="font-semibold">David Park</div>
              <div className="text-primary-foreground/50 text-sm">GIS Director, Urban Planning Dept.</div>
            </div>
          </div>
        </div>
      </section>

      {/* Investor & Interest Section */}
      <section className="py-24 bg-gradient-to-b from-primary to-primary/80">
        <div className="container mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-16">
            {/* Stay Informed */}
            <div className="bg-primary/50 backdrop-blur border border-cyan/20 rounded-2xl p-8 lg:p-10">
              <div className="inline-flex items-center gap-2 bg-cyan/10 border border-cyan/20 rounded-full px-4 py-2 text-sm mb-6">
                <Zap className="w-4 h-4 text-cyan" />
                <span className="text-cyan font-medium">Early Access</span>
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                Be First to Know
              </h3>
              <p className="text-primary-foreground/70 mb-6">
                Join our priority list for exclusive updates on scanAR development milestones, beta testing opportunities, and early-bird pricing.
              </p>
              <form className="space-y-4" onSubmit={(e) => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const name = (form.elements.namedItem('early-name') as HTMLInputElement)?.value || '';
                const email = (form.elements.namedItem('early-email') as HTMLInputElement)?.value || '';
                const industry = (form.elements.namedItem('early-industry') as HTMLSelectElement)?.value || '';
                
                const subject = encodeURIComponent('scanAR - Early Access Interest');
                const body = encodeURIComponent(
                  `Early Access Request:\n\n` +
                  `Name: ${name}\n` +
                  `Email: ${email}\n` +
                  `Industry: ${industry}\n`
                );
                window.location.href = `mailto:chris@consultc4.com?subject=${subject}&body=${body}`;
              }}>
                <input 
                  type="text"
                  name="early-name"
                  placeholder="Your Name" 
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors"
                  required
                />
                <input 
                  type="email"
                  name="early-email"
                  placeholder="Email Address" 
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors"
                  required
                />
                <select 
                  name="early-industry"
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground/70 focus:border-cyan focus:outline-none transition-colors"
                  defaultValue=""
                >
                  <option value="" disabled>What's your industry?</option>
                  <option value="architecture">Architecture</option>
                  <option value="construction">Construction</option>
                  <option value="surveying">Surveying & Geospatial</option>
                  <option value="engineering">Engineering</option>
                  <option value="real-estate">Real Estate</option>
                  <option value="other">Other</option>
                </select>
                <Button type="submit" className="w-full bg-cyan hover:bg-cyan-glow text-primary font-bold py-3 transition-all hover:shadow-glow">
                  Get Early Access Updates
                </Button>
              </form>
            </div>

            {/* Investor Interest */}
            <div className="bg-gradient-to-br from-cyan/10 to-cyan/5 backdrop-blur border border-cyan/30 rounded-2xl p-8 lg:p-10">
              <div className="inline-flex items-center gap-2 bg-primary/50 border border-cyan/30 rounded-full px-4 py-2 text-sm mb-6">
                <Star className="w-4 h-4 text-cyan" />
                <span className="text-cyan font-medium">Investment Opportunity</span>
              </div>
              <h3 className="text-2xl md:text-3xl font-bold mb-4">
                Partner With Us
              </h3>
              <p className="text-primary-foreground/70 mb-4">
                We're building the future of spatial computing. scanAR addresses a $12B+ market with patented technology and a clear path to scale.
              </p>
              <ul className="space-y-3 mb-6 text-sm text-primary-foreground/80">
                <li className="flex items-center gap-3">
                  <Check className="w-4 h-4 text-cyan shrink-0" />
                  <span>Patent-pending hemispherical LiDAR technology</span>
                </li>
                <li className="flex items-center gap-3">
                  <Check className="w-4 h-4 text-cyan shrink-0" />
                  <span>Pre-orders from Fortune 500 companies</span>
                </li>
                <li className="flex items-center gap-3">
                  <Check className="w-4 h-4 text-cyan shrink-0" />
                  <span>Experienced team from Apple, Google & FARO</span>
                </li>
                <li className="flex items-center gap-3">
                  <Check className="w-4 h-4 text-cyan shrink-0" />
                  <span>Series A round currently open</span>
                </li>
              </ul>
              <form className="space-y-4" onSubmit={(e) => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const name = (form.elements.namedItem('investor-name') as HTMLInputElement)?.value || '';
                const company = (form.elements.namedItem('investor-company') as HTMLInputElement)?.value || '';
                const email = (form.elements.namedItem('investor-email') as HTMLInputElement)?.value || '';
                const interest = (form.elements.namedItem('investor-interest') as HTMLSelectElement)?.value || '';
                const message = (form.elements.namedItem('investor-message') as HTMLTextAreaElement)?.value || '';
                
                const subject = encodeURIComponent('scanAR - Investor Inquiry');
                const body = encodeURIComponent(
                  `Investment Inquiry:\n\n` +
                  `Name: ${name}\n` +
                  `Company/Fund: ${company}\n` +
                  `Email: ${email}\n` +
                  `Investment Interest: ${interest}\n` +
                  (message ? `Message: ${message}\n` : '')
                );
                window.location.href = `mailto:chris@consultc4.com?subject=${subject}&body=${body}`;
              }}>
                <div className="grid grid-cols-2 gap-4">
                  <input 
                    type="text"
                    name="investor-name"
                    placeholder="Full Name" 
                    className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors"
                    required
                  />
                  <input 
                    type="text"
                    name="investor-company"
                    placeholder="Company/Fund" 
                    className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors"
                    required
                  />
                </div>
                <input 
                  type="email"
                  name="investor-email"
                  placeholder="Email Address" 
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors"
                  required
                />
                <select
                  name="investor-interest"
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground/70 focus:border-cyan focus:outline-none transition-colors"
                  defaultValue=""
                >
                  <option value="" disabled>Investment Interest Level</option>
                  <option value="50k-250k">$50K - $250K</option>
                  <option value="250k-1m">$250K - $1M</option>
                  <option value="1m-5m">$1M - $5M</option>
                  <option value="5m+">$5M+</option>
                  <option value="strategic">Strategic Partnership</option>
                </select>
                <textarea
                  name="investor-message"
                  placeholder="Brief message (optional)" 
                  rows={2}
                  className="w-full bg-primary/50 border border-cyan/20 rounded-lg px-4 py-3 text-primary-foreground placeholder:text-primary-foreground/40 focus:border-cyan focus:outline-none transition-colors resize-none"
                />
                <Button type="submit" className="w-full bg-gradient-to-r from-cyan to-cyan-glow hover:opacity-90 text-primary font-bold py-3 transition-all hover:shadow-glow">
                  Request Investor Deck
                </Button>
              </form>
              <p className="text-xs text-primary-foreground/40 mt-4 text-center">
                Accredited investors only. NDA required.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-24 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-radial-glow" />
        <div className="container mx-auto px-6 relative z-10">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Ready to Transform How You Capture Reality?
            </h2>
            <p className="text-xl text-primary-foreground/70 mb-10">
              Join the waitlist for scanAR and be among the first to experience the future of 3D mapping.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link to="/shop" state={{ openScanar: true }}>
                <Button size="lg" className="bg-cyan hover:bg-cyan-glow text-primary font-bold px-10 py-6 text-lg transition-all hover:shadow-glow group">
                  Pre-Order Now
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>
            <Link to="/shop">
              <Button size="lg" variant="outline" className="border-cyan/50 text-cyan bg-cyan/10 hover:bg-cyan/20 px-10 py-6 text-lg font-semibold">
                Shop All Products
              </Button>
            </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      {/* Video Modal */}
      {showVideo && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
          onClick={() => setShowVideo(false)}
        >
          <div 
            className="relative w-full max-w-4xl aspect-video"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={() => setShowVideo(false)}
              className="absolute -top-10 right-0 text-white hover:text-cyan transition-colors text-sm font-medium"
            >
              Close ✕
            </button>
            <video 
              src="/videos/scanAR_product_video.mp4" 
              controls 
              autoPlay 
              className="w-full h-full rounded-lg"
            />
          </div>
        </div>
      )}

      <footer className="border-t border-cyan/10 py-12">
        <div className="container mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="bg-primary-foreground rounded-lg p-1">
                <img src={logoBlack} alt="C4 Consulting" className="h-6 w-auto" />
              </div>
              <span className="font-bold">C4 Consulting</span>
            </div>
            <div className="text-primary-foreground/50 text-sm">
              © 2026 Creative Coordinated Construction Consulting, LLC. All rights reserved.
            </div>
          </div>
        </div>
      </footer>

      {/* CSS for float animation */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-20px); }
        }
      `}</style>
    </div>
  );
};

export default ScanarLegacy;