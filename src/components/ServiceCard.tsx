import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Service } from "@/types/service";
import { Star } from "lucide-react";

interface ServiceCardProps {
  service: Service;
  onClick: () => void;
}

const ServiceCard = ({ service, onClick }: ServiceCardProps) => {
  const avgRating = service.reviews.length > 0
    ? service.reviews.reduce((acc, review) => acc + review.rating, 0) / service.reviews.length
    : 0;

  return (
    <Card 
      className="group cursor-pointer overflow-hidden transition-all duration-300 hover:shadow-hover border-border bg-card"
      onClick={onClick}
    >
      <div className="aspect-[4/3] bg-gradient-to-br from-primary/5 to-accent/5 flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <span className="text-6xl opacity-20 group-hover:opacity-30 transition-opacity duration-300">
          {service.category === "Reality Capture" ? "📷" : 
           service.category === "BIM Services" ? "🏗️" : "🎓"}
        </span>
      </div>
      
      <div className="p-6 space-y-4">
        <div>
          <Badge variant="secondary" className="mb-2">
            {service.category}
          </Badge>
          <h3 className="text-xl font-semibold text-foreground group-hover:text-accent transition-colors">
            {service.name}
          </h3>
          <p className="text-sm text-muted-foreground mt-2">
            {service.shortDescription}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {service.reviews.length > 0 && (
            <div className="flex items-center gap-1">
              <Star className="w-4 h-4 fill-accent text-accent" />
              <span className="text-sm font-medium text-foreground">
                {avgRating.toFixed(1)}
              </span>
              <span className="text-xs text-muted-foreground">
                ({service.reviews.length})
              </span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-border">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Starting at</p>
              <p className="text-2xl font-bold text-accent">
                ${service.startingPrice.toLocaleString()}
              </p>
            </div>
            <button className="text-sm font-medium text-accent hover:text-accent/80 transition-colors">
              View Details →
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default ServiceCard;
