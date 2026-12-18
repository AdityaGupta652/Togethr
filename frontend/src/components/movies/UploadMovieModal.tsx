import React, { useState } from 'react';
import { Film, Upload } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import { ApiError } from '@/services/apiClient';
import { mediaService } from '@/services/mediaService';
import type { MovieItem } from '@/types';

const GENRE_OPTIONS = [
  'Uploaded',
  'Action',
  'Adventure',
  'Animation',
  'Comedy',
  'Documentary',
  'Drama',
  'Fantasy',
  'Horror',
  'Sci-Fi',
];

interface UploadMovieModalProps {
  open: boolean;
  onClose: () => void;
  onUploaded: (movie: MovieItem) => void;
}

export const UploadMovieModal: React.FC<UploadMovieModalProps> = ({
  open,
  onClose,
  onUploaded,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Uploaded');
  const [releaseYear, setReleaseYear] = useState(String(new Date().getFullYear()));
  const [description, setDescription] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setFile(null);
    setTitle('');
    setGenre('Uploaded');
    setReleaseYear(String(new Date().getFullYear()));
    setDescription('');
    setProgress(null);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    setFile(selected);
    setError(null);
    if (selected && !title.trim()) {
      setTitle(selected.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Choose a movie file (.mp4, .webm, .mov, .m4v, .mkv) first.');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a movie title.');
      return;
    }

    setUploading(true);
    setError(null);
    setProgress(0);
    try {
      const parsedYear = Number(releaseYear);
      const res = await mediaService.uploadMovie(
        {
          file,
          title: cleanTitle,
          genre,
          description: description.trim() || undefined,
          releaseYear:
            Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2100
              ? parsedYear
              : undefined,
        },
        (pct) => setProgress(pct),
      );
      resetForm();
      onUploaded(res.movie);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload movie');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!uploading) {
          resetForm();
          onClose();
        }
      }}
      title="Upload a Movie"
      subtitle="Upload your own authorized video (.mp4, .webm, .mov, .m4v, .mkv) to stream and Watch Together"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="block rounded-2xl border border-dashed border-white/20 bg-[#0B0D14]/80 p-4 text-center cursor-pointer hover:border-[#8B5CF6]">
          <input
            type="file"
            accept=".mp4,.webm,.mov,.m4v,.mkv,video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            disabled={uploading}
            className="hidden"
          />
          <Film className="h-7 w-7 text-[#A78BFA] mx-auto mb-1.5" />
          {file ? (
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-white truncate">{file.name}</p>
              <p className="text-[11px] text-[#A1A1AA]">
                {(file.size / (1024 * 1024)).toFixed(1)} MB — Click to change file
              </p>
            </div>
          ) : (
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-white">Select video file (up to 500 MB)</p>
              <p className="text-[11px] text-[#A1A1AA]">MP4 or WebM works best across all browsers</p>
            </div>
          )}
        </label>

        <label className="block">
          <span className="text-xs text-[#A1A1AA]">Movie Title</span>
          <input
            type="text"
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={uploading}
            placeholder="e.g. Weekend Home Cut"
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-[#A1A1AA]">Genre</span>
            <select
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              disabled={uploading}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
            >
              {GENRE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs text-[#A1A1AA]">Year</span>
            <input
              type="number"
              min={1900}
              max={2100}
              value={releaseYear}
              onChange={(e) => setReleaseYear(e.target.value)}
              disabled={uploading}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-sm text-white focus:border-[#8B5CF6] focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-[#A1A1AA]">Description (optional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={uploading}
            placeholder="Short note about this movie..."
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-xs text-white focus:border-[#8B5CF6] focus:outline-none"
          />
        </label>

        {uploading && progress !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#C4B5FD]">
              <span>Uploading movie…</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#8B5CF6] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <p className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            disabled={uploading}
            onClick={() => {
              resetForm();
              onClose();
            }}
          >
            Cancel
          </Button>
          <Button type="submit" loading={uploading} leftIcon={<Upload className="h-4 w-4" />}>
            Upload Movie
          </Button>
        </div>
      </form>
    </Modal>
  );
};
