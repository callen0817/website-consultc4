import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Service, CartItem } from "@/types/service";
import { Calendar, Clock } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";

interface BookingModalProps {
  service: Service | null;
  open: boolean;
  onClose: () => void;
  onComplete: (cartItem: CartItem) => void;
}

const BookingModal = ({ service, open, onClose, onComplete }: BookingModalProps) => {
  const [bookingType, setBookingType] = useState<"immediate" | "consultation">("immediate");
  const [selectedDeliverables, setSelectedDeliverables] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [customRequirements, setCustomRequirements] = useState("");
  const [formData, setFormData] = useState<Record<string, string>>({});

  if (!service) return null;

  const handleDeliverablesChange = (deliverable: string, checked: boolean) => {
    if (checked) {
      setSelectedDeliverables([...selectedDeliverables, deliverable]);
    } else {
      setSelectedDeliverables(selectedDeliverables.filter((d) => d !== deliverable));
    }
  };

  const handleSubmit = () => {
    if (selectedDeliverables.length === 0) {
      toast.error("Please select at least one deliverable");
      return;
    }

    const cartItem: CartItem = {
      service,
      quantity: 1,
      selectedDeliverables,
      notes: notes || undefined,
      customRequirements: customRequirements || undefined,
    };

    onComplete(cartItem);
    toast.success("Added to cart!");
    
    // Reset form
    setSelectedDeliverables([]);
    setNotes("");
    setCustomRequirements("");
    setFormData({});
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] p-0">
        <ScrollArea className="max-h-[90vh]">
          <div className="p-6 space-y-6">
            <DialogHeader>
              <DialogTitle className="text-2xl">Configure Service</DialogTitle>
              <p className="text-muted-foreground">{service.name}</p>
            </DialogHeader>

            <div className="space-y-6">
              <div>
                <Label className="text-base font-semibold mb-3 block">Booking Type</Label>
                <RadioGroup value={bookingType} onValueChange={(v: any) => setBookingType(v)}>
                  <div className="flex items-start space-x-3 border border-border rounded-lg p-4 hover:border-accent transition-colors">
                    <RadioGroupItem value="immediate" id="immediate" className="mt-1" />
                    <div className="flex-1">
                      <Label htmlFor="immediate" className="cursor-pointer">
                        <div className="flex items-center gap-2 font-semibold">
                          <Calendar className="w-4 h-4" />
                          Pay & Schedule Now
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Book a time slot and complete payment to secure your service date
                        </p>
                      </Label>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3 border border-border rounded-lg p-4 hover:border-accent transition-colors">
                    <RadioGroupItem value="consultation" id="consultation" className="mt-1" />
                    <div className="flex-1">
                      <Label htmlFor="consultation" className="cursor-pointer">
                        <div className="flex items-center gap-2 font-semibold">
                          <Clock className="w-4 h-4" />
                          Schedule Consultation First
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          Book a consultation to finalize details before payment
                        </p>
                      </Label>
                    </div>
                  </div>
                </RadioGroup>
              </div>

              <div>
                <Label className="text-base font-semibold mb-3 block">
                  Select Deliverables <span className="text-destructive">*</span>
                </Label>
                <div className="space-y-2 border border-border rounded-lg p-4">
                  {service.deliverables.map((deliverable, idx) => (
                    <div key={idx} className="flex items-center space-x-2">
                      <Checkbox
                        id={`deliverable-${idx}`}
                        checked={selectedDeliverables.includes(deliverable)}
                        onCheckedChange={(checked) => handleDeliverablesChange(deliverable, checked as boolean)}
                      />
                      <Label
                        htmlFor={`deliverable-${idx}`}
                        className="text-sm cursor-pointer"
                      >
                        {deliverable}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>

              {service.formFields && service.formFields.length > 0 && (
                <div className="space-y-4">
                  <Label className="text-base font-semibold">Additional Information</Label>
                  {service.formFields.map((field) => (
                    <div key={field.id}>
                      <Label htmlFor={field.id}>
                        {field.label}
                        {field.required && <span className="text-destructive"> *</span>}
                      </Label>
                      {field.type === "textarea" ? (
                        <Textarea
                          id={field.id}
                          value={formData[field.id] || ""}
                          onChange={(e) => setFormData({ ...formData, [field.id]: e.target.value })}
                          className="mt-1"
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={field.id}
                          value={formData[field.id] || ""}
                          onChange={(e) => setFormData({ ...formData, [field.id]: e.target.value })}
                          className="w-full mt-1 px-3 py-2 border border-input rounded-md bg-background"
                        >
                          <option value="">Select...</option>
                          {field.options?.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          id={field.id}
                          type={field.type}
                          value={formData[field.id] || ""}
                          onChange={(e) => setFormData({ ...formData, [field.id]: e.target.value })}
                          className="mt-1"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div>
                <Label htmlFor="notes" className="text-base font-semibold">Additional Notes</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any specific requirements or notes for this service..."
                  className="mt-2"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="custom" className="text-base font-semibold">Other Requirements (Not Listed)</Label>
                <Textarea
                  id="custom"
                  value={customRequirements}
                  onChange={(e) => setCustomRequirements(e.target.value)}
                  placeholder="Describe any custom requirements not listed above..."
                  className="mt-2"
                  rows={3}
                />
              </div>

              <div className="bg-muted/50 rounded-lg p-4 text-sm text-muted-foreground">
                <p className="font-medium text-foreground mb-1">Pricing Disclaimer:</p>
                <p>
                  Final pricing will be confirmed upon site arrival and after due diligence. You will be
                  notified of any price changes and must approve before services are rendered.
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" onClick={onClose} className="flex-1">
                  Cancel
                </Button>
                <Button 
                  onClick={handleSubmit}
                  className="flex-1 bg-accent hover:bg-accent/90 text-accent-foreground"
                >
                  Add to Cart
                </Button>
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default BookingModal;
