import React, { useState, useEffect } from 'react';
import { SecurityPassportCard } from '../components/SecurityPassportCard';
import { API_BASE } from '../api/client';
import { Loader2, AlertCircle } from 'lucide-react';

interface EmbedPassportPageProps {
  referenceId: string;
}

export const EmbedPassportPage: React.FC<EmbedPassportPageProps> = ({ referenceId }) => {
  const [passport, setPassport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPassport = async () => {
      try {
        setLoading(true);
        // Using the existing /api/passports endpoint which returns all passports.
        // We filter it by reference_id. In a real app, there would be a specific endpoint.
        const res = await fetch(`${API_BASE}/api/passports`);
        if (!res.ok) throw new Error('Failed to fetch passport');
        const data = await res.json();
        const found = data.find((p: any) => p.reference_id === referenceId);
        if (found) {
          setPassport(found);
        } else {
          setError('Passport not found');
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    
    fetchPassport();
  }, [referenceId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-transparent">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  if (error || !passport) {
    return (
      <div className="flex justify-center items-center h-screen bg-transparent p-4">
        <div className="bg-sev-critical-bg border border-sev-critical-border text-sev-critical-text p-4 rounded-lg flex items-center gap-3 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-medium">{error || 'Passport not found'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full p-2 flex items-center justify-center bg-transparent">
      <SecurityPassportCard passport={passport} fullSize={true} />
    </div>
  );
};
