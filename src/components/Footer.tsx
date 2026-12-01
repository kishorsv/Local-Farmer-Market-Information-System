import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-[#123B2A] text-white border-t border-[#075B42]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/15">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-xl font-bold tracking-tight">
              Local Farmer Market Information System
            </p>
            <p className="text-sm text-[#E8F0E8]/85 max-w-md leading-relaxed">
              Empowering Farmers. Connecting Markets. Delivering Freshness. Direct agricultural
              market transparency built for growers and local buyers.
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-sm font-semibold text-[#D5A84B]">Platform</p>
            <ul className="space-y-2 text-sm text-[#E8F0E8]/85">
              <li>
                <Link to="/marketplace" className="hover:text-white transition-colors">
                  Marketplace
                </Link>
              </li>
              <li>
                <Link to="/register?role=farmer" className="hover:text-white transition-colors">
                  Join as a Farmer
                </Link>
              </li>
              <li>
                <Link to="/register?role=consumer" className="hover:text-white transition-colors">
                  Buyer Registration
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-white transition-colors">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <p className="text-sm font-semibold text-[#D5A84B]">Resources</p>
            <ul className="space-y-2 text-sm text-[#E8F0E8]/85">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact Support
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <p className="text-sm font-semibold text-[#D5A84B]">Direct Market Desk</p>
            <p className="text-sm text-[#E8F0E8]/85 leading-relaxed">
              Regional Agricultural Exchange Network
              <br />
              support@localfarmermarket.org
              <br />
              Mon – Sat, 6:00 AM – 7:00 PM IST
            </p>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E8F0E8]/75">
          <p>© {new Date().getFullYear()} Local Farmer Market Information System. All rights reserved.</p>
          <p>Transparent Farm-Gate Pricing · Direct Grower Enquiries</p>
        </div>
      </div>
    </footer>
  );
}
