import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  FolderPlus,
  Heart,
  Image as ImageIcon,
  Maximize2,
  Plus,
  RefreshCw,
  Search,
  Share2,
} from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';
import { mediaService } from '@/services/mediaService';
import type { ImageCollection, ImageItem } from '@/types';

const IMAGE_CATEGORIES = ['All', 'Space & Science', 'Digital Art', 'Cinema Stills'] as const;

const OFFLINE_IMAGES: ImageItem[] = [
  {
    id: '44444444-4444-4444-8444-444444444401',
    title: 'Pillars of Creation (NASA/ESA)',
    category: 'Space & Science',
    description: 'Public-domain deep-space star formation photography from NASA/ESA archives.',
    imageUrl: 'https://images-assets.nasa.gov/image/PIA19821/PIA19821~medium.jpg',
    thumbnailUrl: 'https://images-assets.nasa.gov/image/PIA19821/PIA19821~thumb.jpg',
    width: 1600,
    height: 1200,
    downloadAllowed: true,
    isTrending: true,
    isFavourite: false,
  },
  {
    id: '44444444-4444-4444-8444-444444444403',
    title: 'Blender Sintel Concept Frame',
    category: 'Digital Art',
    description: 'Creative Commons production still from Sintel.',
    imageUrl: 'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    thumbnailUrl: 'https://durian.blender.org/wp-content/uploads/2010/06/05.8b_comp_000272.jpg',
    width: 1920,
    height: 817,
    downloadAllowed: true,
    isTrending: true,
    isFavourite: false,
  },
];

export const ImagesPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [onlyFavourites, setOnlyFavourites] = useState(false);

  const [images, setImages] = useState<ImageItem[]>([]);
  const [collections, setCollections] = useState<ImageCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [offlineFallback, setOfflineFallback] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [viewerItem, setViewerItem] = useState<ImageItem | null>(null);
  const [collectionTargetImage, setCollectionTargetImage] = useState<ImageItem | null>(null);
  const [collectionsModalOpen, setCollectionsModalOpen] = useState(false);
  const [newCollectionTitle, setNewCollectionTitle] = useState('');

  const loadImages = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await mediaService.listImages({
        q: query.trim() || undefined,
        category,
        favourites: onlyFavourites && Boolean(user),
      });
      setImages(res.images);
      setOfflineFallback(false);

      if (user) {
        const colls = await mediaService.listCollections();
        setCollections(colls.collections);
      }
    } catch {
      const filtered = OFFLINE_IMAGES.filter((img) => {
        const matchesCat = category === 'All' || img.category === category;
        const matchesQuery = `${img.title} ${img.description ?? ''} ${img.category}`
          .toLowerCase()
          .includes(query.toLowerCase());
        return matchesCat && matchesQuery;
      });
      setImages(filtered);
      setOfflineFallback(true);
    } finally {
      setLoading(false);
    }
  }, [query, category, onlyFavourites, user]);

  useEffect(() => {
    const timer = setTimeout(loadImages, 180);
    return () => clearTimeout(timer);
  }, [loadImages]);

  const toggleFavourite = async (img: ImageItem) => {
    if (!user) {
      setNotice('Sign in to favourite images.');
      return;
    }
    if (offlineFallback) {
      setNotice('Start backend + MySQL to persist favourite images.');
      return;
    }
    try {
      const next = !img.isFavourite;
      await mediaService.setImageFavourite(img.id, next);
      setImages((prev) =>
        prev.map((i) => (i.id === img.id ? { ...i, isFavourite: next } : i)),
      );
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to update favourite');
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newCollectionTitle.trim()) return;
    try {
      const res = await mediaService.createCollection(newCollectionTitle.trim());
      setCollections((prev) => [res.collection, ...prev]);
      setNewCollectionTitle('');
      if (collectionTargetImage) {
        await mediaService.addImageToCollection(res.collection.id, collectionTargetImage.id);
        setCollections((prev) =>
          prev.map((c) => (c.id === res.collection.id ? { ...c, itemCount: c.itemCount + 1 } : c)),
        );
        setNotice(`Saved "${collectionTargetImage.title}" into "${res.collection.title}".`);
        setCollectionTargetImage(null);
        setCollectionsModalOpen(false);
      }
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to create collection');
    }
  };

  const handleAddToCollection = async (collection: ImageCollection) => {
    if (!collectionTargetImage) return;
    try {
      await mediaService.addImageToCollection(collection.id, collectionTargetImage.id);
      setCollections((prev) =>
        prev.map((c) => (c.id === collection.id ? { ...c, itemCount: c.itemCount + 1 } : c)),
      );
      setNotice(`Saved "${collectionTargetImage.title}" into "${collection.title}".`);
      setCollectionTargetImage(null);
      setCollectionsModalOpen(false);
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : 'Unable to add image to collection');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge tone="accent" className="mb-2">
            Images &amp; Galleries
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Visual Collections</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Explore curated photography and artwork, save into personal collections, or share directly in encrypted chats.
          </p>
        </div>
        <Button
          variant="secondary"
          leftIcon={<FolderPlus className="h-4 w-4" />}
          onClick={() => {
            if (!user) {
              setNotice('Sign in to create and organize personal image collections.');
              return;
            }
            setCollectionTargetImage(null);
            setCollectionsModalOpen(true);
          }}
        >
          Collections ({collections.length})
        </Button>
      </div>

      {offlineFallback && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FDE68A]">
          <span>
            Backend/MySQL unreachable—showing offline preview gallery. Start backend + MySQL for collections &amp; favourites.
          </span>
          <Button size="sm" variant="secondary" leftIcon={<RefreshCw className="h-3.5 w-3.5" />} onClick={loadImages}>
            Retry
          </Button>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 px-4 py-2.5 text-xs text-[#C4B5FD]">
          {notice}
        </div>
      )}

      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex flex-1 items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-[#131725] px-4 py-3">
            <Search className="h-4 w-4 text-[#71717A]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search images by title or topic..."
              className="w-full bg-transparent text-sm text-white placeholder-[#71717A] focus:outline-none"
            />
          </div>
          {user && (
            <Button
              variant={onlyFavourites ? 'primary' : 'secondary'}
              leftIcon={<Heart className="h-4 w-4" />}
              onClick={() => setOnlyFavourites((f) => !f)}
            >
              Favourites
            </Button>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {IMAGE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-[#191F30] text-[#A1A1AA] hover:text-white border border-white/[0.06]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <Card key={idx} className="h-60 animate-pulse bg-[#191F30]/60" />
          ))}
        </div>
      ) : images.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-6 w-6" />}
          title="No images match your filters"
          description="Try clearing the search query or choosing another category."
          actionLabel="Reset filters"
          onAction={() => {
            setQuery('');
            setCategory('All');
            setOnlyFavourites(false);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((img) => (
            <Card key={img.id} padding="none" className="overflow-hidden group">
              <div
                onClick={() => setViewerItem(img)}
                className="relative h-56 cursor-pointer bg-[#131725] overflow-hidden"
              >
                <img
                  src={img.thumbnailUrl}
                  alt={img.title}
                  className="h-full w-full object-cover opacity-90 group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D14] via-transparent to-black/35" />
                <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                  <Badge tone="neutral">{img.category}</Badge>
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/50 text-white group-hover:bg-[#8B5CF6] transition">
                    <Maximize2 className="h-4 w-4" />
                  </span>
                </div>
                <div className="absolute bottom-3 inset-x-4">
                  <h2 className="text-sm font-bold text-white truncate">{img.title}</h2>
                  {img.width && img.height && (
                    <p className="text-[11px] text-white/75">
                      {img.width}×{img.height}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleFavourite(img)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                      img.isFavourite
                        ? 'bg-[#8B5CF6]/20 text-[#C4B5FD]'
                        : 'bg-white/[0.05] text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" fill={img.isFavourite ? 'currentColor' : 'none'} />
                    <span>{img.isFavourite ? 'Saved' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) {
                        setNotice('Sign in to organize images into collections.');
                        return;
                      }
                      setCollectionTargetImage(img);
                      setCollectionsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Collect</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/chats')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-[#A1A1AA] hover:text-white transition"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Fullscreen Lightbox Viewer */}
      <Modal
        open={Boolean(viewerItem)}
        onClose={() => setViewerItem(null)}
        title={viewerItem?.title ?? ''}
        subtitle={viewerItem?.description ?? viewerItem?.category}
        maxWidthClass="max-w-4xl"
      >
        {viewerItem && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl bg-[#0B0D14] border border-white/10 flex items-center justify-center max-h-[65vh]">
              <img
                src={viewerItem.imageUrl}
                alt={viewerItem.title}
                className="max-h-[65vh] w-auto object-contain"
              />
            </div>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <span className="text-xs text-[#A1A1AA]">
                {viewerItem.downloadAllowed
                  ? 'Permitted for personal download'
                  : 'View-only (download disabled by source policy)'}
              </span>
              <div className="flex gap-2">
                {viewerItem.downloadAllowed && (
                  <a
                    href={viewerItem.imageUrl}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.06]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download</span>
                  </a>
                )}
                <Button leftIcon={<Share2 className="h-4 w-4" />} onClick={() => navigate('/chats')}>
                  Share to Chat
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Personal Image Collections Modal */}
      <Modal
        open={collectionsModalOpen}
        onClose={() => {
          setCollectionsModalOpen(false);
          setCollectionTargetImage(null);
        }}
        title={
          collectionTargetImage
            ? `Save "${collectionTargetImage.title}" to Collection`
            : 'Your Image Collections'
        }
        subtitle="Organize saved visuals across categories"
      >
        <div className="space-y-4">
          <form onSubmit={handleCreateCollection} className="flex gap-2">
            <input
              type="text"
              value={newCollectionTitle}
              onChange={(e) => setNewCollectionTitle(e.target.value)}
              placeholder="New collection name..."
              className="flex-1 rounded-xl border border-white/10 bg-[#191F30] px-3 py-2 text-sm text-white placeholder-[#71717A] focus:border-[#8B5CF6] focus:outline-none"
            />
            <Button type="submit" size="sm">
              Create
            </Button>
          </form>

          {collections.length === 0 ? (
            <p className="text-xs text-[#A1A1AA]">No collections yet. Create one above!</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {collections.map((coll) => (
                <div
                  key={coll.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#191F30] px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{coll.title}</p>
                    <p className="text-[11px] text-[#A1A1AA]">{coll.itemCount} images</p>
                  </div>
                  {collectionTargetImage && (
                    <Button size="sm" variant="secondary" onClick={() => handleAddToCollection(coll)}>
                      Save
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
