import React, { useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { useOfferTrust } from '../../store/offerTrustContext';

export const CandidateProfile: React.FC = () => {
  const { isDemoMode, currentUser, updateProfile } = useOfferTrust();
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title);
  const [location, setLocation] = useState(currentUser.location);
  const [workAuthDemo, setWorkAuthDemo] = useState(
    currentUser.workAuthDemo ?? (isDemoMode ? 'US Citizen (Demo Profile)' : '')
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({ name, title, location, workAuthDemo });
  };

  return (
    <DashboardShell
      role="candidate"
      title="Candidate Profile"
      subtitle={
        isDemoMode
          ? 'Manage your identity metadata and notification preferences in the Demo Sandbox.'
          : 'Manage your candidate profile details and Offer Passport identity metadata.'
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader title="Profile Details" description="Displayed on shared Offer Passports." />
          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email</label>
                <input
                  type="email"
                  disabled
                  value={currentUser.email}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Current Headline</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Location</label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                {isDemoMode ? 'Work Authorization Note (Demo)' : 'Work Authorization Status'}
              </label>
              <input
                type="text"
                value={workAuthDemo}
                onChange={(e) => setWorkAuthDemo(e.target.value)}
                placeholder="e.g. US Citizen / Authorized to work"
                className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" leftIcon={<Save className="h-4 w-4" />}>
                Save Profile Changes
              </Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Account Trust Posture" />
          <div className="mt-4 space-y-3 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-slate-800">
                {isDemoMode ? 'Demo Identity Profile Active' : 'Verified Account Active'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Account Status</span>
              <Badge tone="emerald">{currentUser.status}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">{isDemoMode ? 'Sandbox Mode' : 'Storage'}</span>
              <Badge tone="blue">{isDemoMode ? 'Local Storage' : 'Encrypted Session'}</Badge>
            </div>
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
};
