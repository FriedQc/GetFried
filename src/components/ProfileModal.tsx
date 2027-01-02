import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { UserProfile } from '../types';

interface ProfileModalProps {
  initialProfile: UserProfile | null;
  onSave: (gamertag: string, avatarDataUrl: string) => void;
  onUploadAvatar: (file: File) => Promise<string>;
  onClose?: () => void;
}

export function ProfileModal({
  initialProfile,
  onSave,
  onUploadAvatar,
  onClose,
}: ProfileModalProps) {
  const [gamertag, setGamertag] = useState(initialProfile?.gamertag ?? '');
  const [avatarDataUrl, setAvatarDataUrl] = useState(initialProfile?.avatarDataUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const compressed = await onUploadAvatar(file);
      setAvatarDataUrl(compressed);
    } catch {
      setError('Impossible de charger cette image.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = gamertag.trim();
    if (!clean) {
      setError('Entre un gamertag.');
      return;
    }
    onSave(clean, avatarDataUrl);
    onClose?.();
  };

  return (
    <div className="profile-backdrop">
      <form className="profile-card" onSubmit={handleSubmit}>
        <h2>Profil GetFried</h2>
        <p>Sauvegardé localement dans ton navigateur. Ta photo reste visible en vocal.</p>

        <div className="profile-avatar-row">
          <div className="profile-avatar-preview">
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt={gamertag || 'Avatar'} />
            ) : (
              <span>{(gamertag || 'G').slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <label className="profile-upload-btn">
            {uploading ? 'Chargement...' : 'Choisir une photo'}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              disabled={uploading}
              hidden
            />
          </label>
        </div>

        <label className="profile-field">
          <span>Gamertag</span>
          <input
            type="text"
            value={gamertag}
            onChange={(e) => setGamertag(e.target.value)}
            placeholder="Ex. Fried52qc"
            maxLength={24}
            autoFocus
          />
        </label>

        {error && <div className="profile-error">{error}</div>}

        <div className="profile-actions">
          {onClose && initialProfile && (
            <button type="button" className="btn-secondary" onClick={onClose}>
              Annuler
            </button>
          )}
          <button type="submit" className="btn-primary" disabled={uploading}>
            Enregistrer
          </button>
        </div>
      </form>
    </div>
  );
}
