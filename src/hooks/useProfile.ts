import { useCallback, useEffect, useState } from 'react';
import type { UserProfile } from '../types';

const STORAGE_KEY = 'getfried_profile_v2';

function compressAvatar(file: File, maxSize = 160): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture image impossible'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Image invalide'));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (!parsed.gamertag || typeof parsed.gamertag !== 'string') return null;
      return {
        gamertag: parsed.gamertag.trim(),
        avatarDataUrl: typeof parsed.avatarDataUrl === 'string' ? parsed.avatarDataUrl : '',
      };
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!profile) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore si le stockage local est plein
    }
  }, [profile]);

  const saveProfile = useCallback((gamertag: string, avatarDataUrl = '') => {
    const clean = gamertag.trim();
    if (!clean) return;
    const next: UserProfile = { gamertag: clean, avatarDataUrl };
    setProfile(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const uploadAvatar = useCallback(async (file: File) => {
    const dataUrl = await compressAvatar(file);
    setProfile((prev) => {
      const next: UserProfile = {
        gamertag: prev?.gamertag || 'Joueur',
        avatarDataUrl: dataUrl,
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    return dataUrl;
  }, []);

  return { profile, saveProfile, uploadAvatar };
}
