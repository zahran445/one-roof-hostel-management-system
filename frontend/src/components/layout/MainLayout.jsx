import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

const TITLES = {
  '/': 'Dashboard',
  '/residents': 'Residents',
  '/rooms': 'Rooms & Beds',
  '/enquiries': 'Enquiries & Admissions',
  '/payments': 'Rent & Payments',
  '/expenses': 'Expenses',
  '/complaints': 'Complaints & Maintenance',
  '/visitors': 'Visitor Register',
  '/notifications': 'Notifications & Reminders',
  '/inventory': 'Inventory Management',
  '/reports': 'Reports & Analytics',
  '/settings': 'Settings',
};

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { pathname } = useLocation();
  const base = '/' + (pathname.split('/')[1] || '');
  const pageTitle = TITLES[base] || 'ONE ROOF';

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar onMenuClick={() => setSidebarOpen(true)} pageTitle={pageTitle} />
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
