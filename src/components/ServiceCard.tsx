import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Service } from "@/types/service";
import { Star, ArrowRight } from "lucide-react";

interface ServiceCardProps {
  service: Service;
  onClick: () => void;
}

const ServiceCard = ({ service, onClick }: ServiceCardProps) => {
  const avgRating = service.reviews.length > 0
    ? service.reviews.reduce((acc, review) => acc + review.rating, 0) / service.reviews.length
    : 0;

  const isPreorder = ["scanar-360", "scanar", "scanhub"].includes(service.id);

  return (
    <Card 
      className="group cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-hover border border-border bg-card relative"
      onClick={onClick}
    >
      {/* Preorder Banner - Only for specific products */}
      {isPreorder && (
        <div className="bg-primary text-primary-foreground py-2 px-4 text-center text-sm font-medium">
          PREORDER ONLY
        </div>
      )}

      {/* Product Image */}
      <div className="aspect-[4/3] bg-muted flex items-center justify-center relative overflow-hidden p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-transparent to-muted/50" />
        <span className="text-6xl opacity-40 relative z-10">
          {service.category === "Laser Scanners" ? "📷" :
           service.category === "Reality Capture" ? "🎥" : 
           service.category === "BIM Services" ? "🏗️" : "🎓"}
        </span>
        <Badge variant="secondary" className="absolute top-3 right-3">
          {service.category}
        </Badge>
      </div>
      
      <div className="p-6 space-y-3">
        <div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {service.name}
          </h3>
          
          {service.reviews.length > 0 && (
            <div className="flex items-center gap-1 mb-3">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              <span className="text-sm font-medium text-foreground">
                {avgRating.toFixed(1)}
              </span>
            </div>
          )}

          <p className="text-sm text-muted-foreground leading-relaxed">
            {service.shortDescription}
          </p>
        </div>

        <div className="pt-4 flex items-end justify-between">
          <div>
            <p className="text-xs text-muted-foreground mb-1">{isPreorder ? "PREORDER PRICE" : "STARTING AT"}</p>
            <p className="text-2xl font-bold text-foreground">
              {service.startingPrice === 0 ? "Contact Us" : `$${service.startingPrice.toLocaleString()}`}
              {service.startingPrice > 0 && <span className="text-sm font-normal text-muted-foreground">/unit</span>}
            </p>
          </div>
          <button 
            className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors"
            aria-label="View details"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </Card>
  );
};

export default ServiceCard;
