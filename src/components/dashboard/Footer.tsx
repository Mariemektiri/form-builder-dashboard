'use client';

import { useEffect, useState } from 'react';
import { FaEnvelope, FaFacebook, FaInstagram, FaLinkedin, FaMapMarkerAlt, FaPhone, FaTwitter } from 'react-icons/fa';
import { API_URL, apiFetch } from '@/lib/api';

interface Settings {
  siteName?: string;
  footerText?: string;
  contactEmail?: string;
  phone?: string;
  address?: string;
  logoUrl?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  linkedin?: string;
}

const SOCIAL = [
  { key: 'facebook', icon: FaFacebook, label: 'Facebook' },
  { key: 'instagram', icon: FaInstagram, label: 'Instagram' },
  { key: 'twitter', icon: FaTwitter, label: 'Twitter' },
  { key: 'linkedin', icon: FaLinkedin, label: 'LinkedIn' },
] as const;

export default function Footer() {
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    apiFetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then(setSettings)
      .catch(() => setSettings(null));
  }, []);

  if (!settings) return null;
  const siteName = settings.siteName || 'Ezza Creative';
  // Chaque logo envoyé a un nom unique (logo_<horodatage>), donc pas besoin de casser le cache.
  const logoSrc = settings.logoUrl ? `${API_URL}${settings.logoUrl}` : '/ezza.jpg';

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo servi par l'API, URL variable */}
          <img src={logoSrc} alt={`${siteName} logo`} className="h-8 w-auto rounded" />
          <div>
            <p className="font-medium text-slate-700">{siteName}</p>
            {settings.footerText && <p className="text-xs">{settings.footerText}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
          {settings.phone && (
            <span className="inline-flex items-center gap-1.5">
              <FaPhone aria-hidden /> {settings.phone}
            </span>
          )}
          {settings.contactEmail && (
            <a href={`mailto:${settings.contactEmail}`} className="inline-flex items-center gap-1.5 hover:text-slate-800">
              <FaEnvelope aria-hidden /> {settings.contactEmail}
            </a>
          )}
          {settings.address && (
            <span className="inline-flex items-center gap-1.5">
              <FaMapMarkerAlt aria-hidden /> {settings.address}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-base">
          {SOCIAL.map(({ key, icon: Icon, label }) =>
            settings[key] ? (
              <a key={key} href={settings[key]} target="_blank" rel="noopener noreferrer" aria-label={label} className="hover:text-slate-800">
                <Icon />
              </a>
            ) : null
          )}
          <span className="text-xs">© {new Date().getFullYear()} {siteName}</span>
        </div>
      </div>
    </footer>
  );
}
