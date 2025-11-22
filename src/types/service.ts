export interface Service {
  id: string;
  category: string;
  name: string;
  description: string;
  shortDescription: string;
  startingPrice: number;
  image: string;
  features: string[];
  deliverables: string[];
  reviews: Review[];
  formFields?: FormField[];
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
}

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'multiselect' | 'checkbox';
  options?: string[];
  required: boolean;
}

export interface CartItem {
  service: Service;
  quantity: number;
  selectedDeliverables: string[];
  notes?: string;
  customRequirements?: string;
}

export interface BookingDetails {
  bookingType: 'immediate' | 'consultation';
  timeSlot?: string;
  dateRange?: {
    start: string;
    end: string;
  };
}
