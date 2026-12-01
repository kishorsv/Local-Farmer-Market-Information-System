import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle, MapPin, ArrowUpRight } from 'lucide-react';
import type { Crop } from '../types';
import CropImage from './CropImage';

interface CropCardProps {
  crop: Crop;
}

export function AvailabilityText({ status }: { status: Crop['availability_status'] }) {
  if (status === 'available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#075B42]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Available</span>
      </span>
    );
  }
  if (status === 'limited') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Limited Stock</span>
      </span>
    );
  }
  if (status === 'draft') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#66756B]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Draft</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626]">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      <span>Unavailable</span>
    </span>
  );
}

export default function CropCard({ crop }: CropCardProps) {
  return (
    <article className="group bg-white rounded-xl border border-[#E3EAE3] overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md">
      <Link to={`/crops/${crop.id}`} className="block aspect-[4/3] bg-[#E8F0E8] overflow-hidden">
        <CropImage
          src={crop.image_path}
          alt={`${crop.crop_name} harvested in ${crop.district}`}
          title={crop.crop_name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#66756B]">
            <span className="truncate">{crop.category}</span>
            <AvailabilityText status={crop.availability_status} />
          </div>

          <Link to={`/crops/${crop.id}`} className="block">
            <h3 className="font-display text-base font-semibold text-[#17251D] leading-snug group-hover:text-[#075B42] transition-colors line-clamp-1">
              {crop.crop_name}
            </h3>
          </Link>

          <div className="flex items-baseline justify-between gap-2 pt-1">
            <p className="font-mono tabular-nums text-base font-medium text-[#123B2A]">
              ₹{Number(crop.price).toLocaleString('en-IN')}
              <span className="text-xs font-sans text-[#66756B]"> / {crop.price_unit}</span>
            </p>
            <p className="font-mono tabular-nums text-xs text-[#66756B]">
              {Number(crop.quantity).toLocaleString('en-IN')} {crop.quantity_unit} left
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E3EAE3] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#17251D] truncate">
              {crop.farm_name || crop.farmer_name}
            </p>
            <p className="text-xs text-[#66756B] flex items-center gap-1 truncate mt-0.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {crop.district}, {crop.state}
              </span>
            </p>
          </div>

          <Link
            to={`/crops/${crop.id}`}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E3EAE3] text-xs font-semibold text-[#123B2A] hover:bg-[#E8F0E8] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View Details</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
